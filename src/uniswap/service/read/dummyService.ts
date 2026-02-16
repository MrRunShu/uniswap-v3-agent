import { getReadCtx, getRunMode, getDefaultNetwork, getRpcUrl } from "../config/runtime";
import { UNISWAP_ADDRESSES } from "../config/addresses";
import type { Network } from "../config/types";

export async function uniswapDummyService(network?: Network) {
  const start = Date.now();

  const resolvedNetwork = network ?? getDefaultNetwork();
  const mode = getRunMode();

  const result: any = {
    ok: true,
    layer: "service",
    requestedNetwork: network ?? null,
    resolvedNetwork,
    mode,
    runtime: {},
    rpc: {},
    provider: {},
    contracts: {},
    meta: {},
  };

  try {
    // ---------- runtime ----------
    result.runtime = {
      defaultNetwork: getDefaultNetwork(),
      runMode: mode,
    };

    // ---------- rpc ----------
    const rpcUrl = getRpcUrl(resolvedNetwork);
    result.rpc = { rpcUrl };

    // ---------- provider ----------
    const { provider } = getReadCtx(resolvedNetwork);
    const [blockNumber, chain] = await Promise.all([
      provider.getBlockNumber(),
      provider.getNetwork(),
    ]);

    result.provider = {
      blockNumber,
      chainId: Number(chain.chainId),
    };

    // ---------- contracts ----------
    const addr = UNISWAP_ADDRESSES[resolvedNetwork];

    const codes = await Promise.all([
      provider.getCode(addr.factory),
      provider.getCode(addr.router02),
      provider.getCode(addr.quoter),
      provider.getCode(addr.positionManager),
    ]);

    result.contracts = {
      factory: codes[0] !== "0x",
      router02: codes[1] !== "0x",
      quoter: codes[2] !== "0x",
      positionManager: codes[3] !== "0x",
    };
  } catch (e: any) {
    result.ok = false;
    result.error = e?.message ?? String(e);
  }

  result.meta = {
    durationMs: Date.now() - start,
    timestamp: new Date().toISOString(),
  };

  return result;
}