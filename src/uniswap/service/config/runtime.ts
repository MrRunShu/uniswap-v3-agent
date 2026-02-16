import { JsonRpcProvider, Wallet, type Signer } from "ethers";
import type { Network, RunMode } from "./types";
import "dotenv/config";

/**
 * Define test mode from env
 */
export const TEST_MODE: boolean =
  process.env.TEST_MODE === "true";

/**
 * Resolve current run mode from env
 */
export function getRunMode(): RunMode {
  return TEST_MODE ? "test" : "prod";
}

/**
 * Default network resolution (explicit > env > availability-based fallback)
 */
export function getDefaultNetwork(): Network {
  // 1) explicit env default
  const envDefault = process.env.DEFAULT_NETWORK
  if (envDefault) return envDefault as Network;

  // 2) availability-based fallback (prod only)
  // Prefer base if configured, otherwise baseSepolia.
  // In test mode, network mostly affects address-book choices; we still default to base.
  const mode = getRunMode();
  if (mode === "test") return "base";

  if (process.env.ETHEREUM_PROVIDER_BASE) return "base";
  if (process.env.ETHEREUM_PROVIDER_BASESEPOLIA) return "baseSepolia";

  // 3) If nothing is configured, fail loudly
  throw new Error(
    "[runtime] Cannot determine default network. Set UNISWAP_DEFAULT_NETWORK/DEFAULT_NETWORK or provide ETHEREUM_PROVIDER_BASE / ETHEREUM_PROVIDER_BASESEPOLIA."
  );
}

/**
 * Resolve RPC URL based on network + run mode
 */
export function getRpcUrl(network: Network): string {
  const mode = getRunMode();

  if (mode === "test") {
    const localRpc = process.env.LOCAL_RPC_URL;
    if (!localRpc) {
      throw new Error("[runtime] TEST_MODE=true but LOCAL_RPC_URL is not set");
    }
    return localRpc;
  }

  // prod mode
  switch (network) {
    case "base": {
      const url = process.env.ETHEREUM_PROVIDER_BASE;
      if (!url) {
        throw new Error("[runtime] Missing ETHEREUM_PROVIDER_BASE in prod mode");
      }
      return url;
    }

    case "baseSepolia": {
      const url = process.env.ETHEREUM_PROVIDER_BASESEPOLIA;
      if (!url) {
        throw new Error("[runtime] Missing ETHEREUM_PROVIDER_BASESEPOLIA in prod mode");
      }
      return url;
    }

    default:
      // TypeScript should prevent this, but keeps runtime safe
      throw new Error(`[runtime] Unsupported network: ${network}`);
  }
}

/**
 * Provider cache (per run mode + network)
 * Prevents re-creating providers on every action call.
 */
const providerCache = new Map<string, JsonRpcProvider>();

/**
 * Get an ethers JsonRpcProvider for the given network (or default network)
 * This is the ONLY place where a provider should be constructed.
 */
export function getProvider(network?: Network): JsonRpcProvider {
  const n = network ?? getDefaultNetwork();
  const mode = getRunMode();
  const key = `${mode}:${n}`;

  const cached = providerCache.get(key);
  if (cached) return cached;

  const rpcUrl = getRpcUrl(n);
  const provider = new JsonRpcProvider(rpcUrl);
  providerCache.set(key, provider);
  return provider;
}

/**
 * Get a signer for write operations.
 * This is the ONLY place where a private key should be read from env.
 */
export function getSigner(network?: Network): Signer {
  const pk = process.env.EVM_PRIVATE_KEY;
  if (!pk) throw new Error("[runtime] EVM_PRIVATE_KEY is required for signing transactions");

  const provider = getProvider(network);
  return new Wallet(pk, provider);
}

/**
 * Convenience contexts for actions/adapters
 */
export function getReadCtx(network?: Network): { network: Network; provider: JsonRpcProvider } {
  const n = network ?? getDefaultNetwork();
  const provider = getProvider(n);
  return { network: n, provider };
}

export function getWriteCtx(network?: Network): {
  network: Network;
  provider: JsonRpcProvider;
  signer: Signer;
} {
  const n = network ?? getDefaultNetwork();
  const provider = getProvider(n);
  const signer = getSigner(n);
  return { network: n, provider, signer };
}

/**
 * Optional: for tests
 */
export function clearProviderCache(): void {
  providerCache.clear();
}
