import { ethers } from "ethers";
import QuoterV2ABI from "../../abis/QuoterV2.json";
import { UNISWAP_ADDRESSES } from "../config/addresses";
import { encodePath } from "../utils/pathEncoding";
import { getSwapRouter02 } from "../config/contracts";
import type { Network } from "../config/types";
import { getReadCtx } from "../config/runtime";

export type QuoteReadOpts = {
  network?: Network;
  provider?: ethers.Provider; // optional override (tests/special cases)
};

function resolveRead(opts: QuoteReadOpts) {
  const ctx = getReadCtx(opts.network);
  return {
    network: opts.network ?? ctx.network,
    provider: opts.provider ?? ctx.provider,
  };
}

export function getQuoterV2(provider: ethers.Provider, network: Network) {
  return new ethers.Contract(UNISWAP_ADDRESSES[network].quoter, QuoterV2ABI as any, provider);
}

export async function quoteExactInputSingleV2(
  params: {
    tokenIn: string;
    tokenOut: string;
    amountIn: bigint;
    fee: number;
    sqrtPriceLimitX96?: bigint;
  },
  opts: QuoteReadOpts = {}
): Promise<{
  amountOut: bigint;
  sqrtPriceX96After: bigint;
  initializedTicksCrossed: number;
  gasEstimate: bigint;
}> {
  const { provider, network } = resolveRead(opts);

  const quoter = getQuoterV2(provider, network);
  const [amountOut, sqrtAfter, ticks, gas] = await (quoter as any).quoteExactInputSingle.staticCall({
    tokenIn: params.tokenIn,
    tokenOut: params.tokenOut,
    amountIn: params.amountIn,
    fee: params.fee,
    sqrtPriceLimitX96: params.sqrtPriceLimitX96 ?? 0n,
  });

  return {
    amountOut: BigInt(amountOut),
    sqrtPriceX96After: BigInt(sqrtAfter),
    initializedTicksCrossed: Number(ticks),
    gasEstimate: BigInt(gas),
  };
}

export async function quoteExactInputPathV2(
  params: { tokens: string[]; fees: number[]; amountIn: bigint },
  opts: QuoteReadOpts = {}
): Promise<{
  amountOut: bigint;
  sqrtPriceX96After: bigint;
  initializedTicksCrossed: number;
  gasEstimate: bigint;
}> {
  const { provider, network } = resolveRead(opts);

  const quoter = getQuoterV2(provider, network);
  const path = ethers.getBytes(encodePath(params.tokens, params.fees));

  const [amountOut, sqrtAfter, ticks, gas] = await (quoter as any).quoteExactInput.staticCall({
    path,
    amountIn: params.amountIn,
  });

  return {
    amountOut: BigInt(amountOut),
    sqrtPriceX96After: BigInt(sqrtAfter),
    initializedTicksCrossed: Number(ticks),
    gasEstimate: BigInt(gas),
  };
}

/**
 * Router02: simulate exactInput (bytes path) via staticCall for offline quote
 * read-only
 */
export async function simulateExactInputPathV02(
  params: { tokens: string[]; fees: number[]; amountIn: ethers.BigNumberish },
  opts: QuoteReadOpts = {}
): Promise<bigint> {
  const { provider, network } = resolveRead(opts);

  const router = getSwapRouter02(provider as any, network);
  const path = encodePath(params.tokens, params.fees);

  const amountOut: bigint = await (router as any).staticCall.exactInput({
    path,
    recipient: ethers.ZeroAddress, // ignored in static
    amountIn: params.amountIn,
    amountOutMinimum: 0n,
  });

  return BigInt(amountOut);
}
