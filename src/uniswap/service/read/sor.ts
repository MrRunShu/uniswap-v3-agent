import type { ethers } from "ethers";
import { UNISWAP_ADDRESSES } from "../config/addresses";
import type { Network } from "../config/types";
import { encodePath } from "../utils/pathEncoding";
import { getReadCtx } from "../config/runtime";
import { quoteExactInputSingleV2, simulateExactInputPathV02 } from "./quoteActions";

export type SingleRoute = {
  kind: "single";
  tokenIn: string;
  tokenOut: string;
  fee: number; // 500 | 3000 | 10000
};

export type PathRoute = {
  kind: "path";
  tokens: string[]; // [tokenIn, mid, tokenOut] for 2-hop; can be single-hop too
  fees: number[]; // [feeInToMid, feeMidToOut]
};

export type CandidateRoute = SingleRoute | PathRoute;

export type BestRouteResult = {
  route: CandidateRoute;
  amountOut: bigint;
  diagnostics?: {
    quotesTried: { route: CandidateRoute; ok: boolean; amountOut?: bigint; error?: string }[];
  };
};

export type SorReadOpts = {
  network?: Network;
  provider?: ethers.Provider; // optional override (tests/special cases)
};

function resolveRead(opts: SorReadOpts) {
  const ctx = getReadCtx(opts.network);
  return {
    network: opts.network ?? ctx.network,
    provider: opts.provider ?? ctx.provider,
  };
}

const COMMON_FEE_TIERS = [500, 3000, 10000];

/**
 * Build a small candidate set: single-hop across common fee tiers,
 * plus 2-hop via WETH and USDC if distinct.
 *
 * Pure logic: no provider, no env.
 */
export function buildCandidateRoutes(
  network: Network,
  tokenIn: string,
  tokenOut: string
): CandidateRoute[] {
  const a = UNISWAP_ADDRESSES[network];
  const weth = a.weth;
  const usdc = a.usdc;

  const inL = tokenIn.toLowerCase();
  const outL = tokenOut.toLowerCase();
  const wethL = weth.toLowerCase();
  const usdcL = usdc.toLowerCase();

  const candidates: CandidateRoute[] = [];

  // single-hop across common fee tiers
  for (const fee of COMMON_FEE_TIERS) {
    candidates.push({ kind: "single", tokenIn, tokenOut, fee });
  }

  // 2-hop via WETH
  if (inL !== wethL && outL !== wethL) {
    for (const f1 of COMMON_FEE_TIERS) {
      for (const f2 of COMMON_FEE_TIERS) {
        candidates.push({ kind: "path", tokens: [tokenIn, weth, tokenOut], fees: [f1, f2] });
      }
    }
  }

  // 2-hop via USDC
  if (inL !== usdcL && outL !== usdcL) {
    for (const f1 of COMMON_FEE_TIERS) {
      for (const f2 of COMMON_FEE_TIERS) {
        candidates.push({ kind: "path", tokens: [tokenIn, usdc, tokenOut], fees: [f1, f2] });
      }
    }
  }

  return candidates;
}

/**
 * Quote a single candidate route.
 * - single-hop: QuoterV2
 * - path: Router02 staticCall simulation
 *
 * NOTE:
 * - No validation here
 * - No provider construction / env access here
 * - Provider/network default resolution happens via runtime(getReadCtx)
 */
export async function quoteCandidate(
  amountIn: bigint,
  route: CandidateRoute,
  opts: SorReadOpts = {}
): Promise<bigint> {
  const { provider, network } = resolveRead(opts);

  if (route.kind === "single") {
    const res = await quoteExactInputSingleV2(
      {
        tokenIn: route.tokenIn,
        tokenOut: route.tokenOut,
        amountIn,
        fee: route.fee,
        sqrtPriceLimitX96: 0n,
      },
      { provider, network }
    );
    return res.amountOut;
  }

  // Some QuoterV2 deployments revert for path; simulate via Router02 instead
  return await simulateExactInputPathV02(
    { tokens: route.tokens, fees: route.fees, amountIn },
    { provider, network }
  );
}

/**
 * Compute best route by trying a small curated set of candidates and selecting max amountOut.
 * Failing quotes are ignored. Throws if none succeed.
 */
export async function findBestRoute(
  tokenIn: string,
  tokenOut: string,
  amountIn: bigint,
  opts: SorReadOpts = {}
): Promise<BestRouteResult> {
  const { network } = resolveRead(opts);

  const candidates = buildCandidateRoutes(network, tokenIn, tokenOut);
  const tried: { route: CandidateRoute; ok: boolean; amountOut?: bigint; error?: string }[] = [];

  let best: { route: CandidateRoute; amountOut: bigint } | undefined;

  for (const route of candidates) {
    try {
      const amountOut = await quoteCandidate(amountIn, route, opts);
      tried.push({ route, ok: true, amountOut });

      if (!best || amountOut > best.amountOut) {
        best = { route, amountOut };
      }
    } catch (e: any) {
      tried.push({ route, ok: false, error: e?.shortMessage || e?.message || String(e) });
    }
  }

  if (!best) {
    const errors = tried
      .filter(t => !t.ok)
      .map(t => t.error)
      .slice(0, 3)
      .join(" | ");
    throw new Error(`All candidate routes failed to quote. Sample errors: ${errors}`);
  }

  return { route: best.route, amountOut: best.amountOut, diagnostics: { quotesTried: tried } };
}

/** Convenience helper to pre-encode a path for external use (e.g., doing the actual swap). */
export function buildEncodedPath(route: CandidateRoute): string | undefined {
  if (route.kind !== "path") return undefined;
  return encodePath(route.tokens, route.fees);
}
