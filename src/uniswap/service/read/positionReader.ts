import { ethers } from "ethers";
import NonfungiblePositionManagerABI from "../../abis/NonfungiblePositionManager.json";
import { UNISWAP_ADDRESSES } from "../config/addresses";
import { getPositionManager } from "../config/contracts";
import type { Network } from "../config/types";
import { getReadCtx } from "../config/runtime";

export type OwnerPosition = {
  tokenId: number;
  token0: string;
  token1: string;
  fee: number;
  tickLower: number;
  tickUpper: number;
  liquidity: string;
};

export type PositionReadOpts = {
  network?: Network;
  provider?: ethers.Provider; // optional override for tests/special cases
};

function resolveRead(opts: PositionReadOpts) {
  const ctx = getReadCtx(opts.network);
  return {
    network: opts.network ?? ctx.network,
    provider: opts.provider ?? ctx.provider,
  };
}

/**
 * 查询某个头寸信息（positions(tokenId)）
 */
export async function getPositionInfo(tokenId: number, opts: PositionReadOpts = {}) {
  const { provider, network } = resolveRead(opts);
  const npm = getPositionManager(provider, network);
  return npm.positions(tokenId);
}

/**
 * 基于 ERC721 枚举：balanceOf + tokenOfOwnerByIndex 列举该钱包持有的所有 tokenId
 * 然后调用 positions(tokenId) 获取详情。若合约不支持 enumerable，返回空数组（可在上层改用事件扫描方案）。
 */
export async function listPositionsByOwner(
  owner: string,
  opts: PositionReadOpts = {}
): Promise<OwnerPosition[]> {
  const { provider, network } = resolveRead(opts);

  const npmAddr = UNISWAP_ADDRESSES[network].positionManager;
  const npm = new ethers.Contract(npmAddr, NonfungiblePositionManagerABI as any, provider);

  const results: OwnerPosition[] = [];

  let count = 0n;
  try {
    count = await npm.balanceOf(owner);
  } catch {
    // enumerable not supported
    return results;
  }

  const total = Number(count);
  for (let i = 0; i < total; i++) {
    try {
      const tokenId: bigint = await npm.tokenOfOwnerByIndex(owner, i);
      const p = await npm.positions(tokenId);
      results.push({
        tokenId: Number(tokenId),
        token0: p[2],
        token1: p[3],
        fee: Number(p[4]),
        tickLower: Number(p[5]),
        tickUpper: Number(p[6]),
        liquidity: p[7].toString(),
      });
    } catch {
      // skip
    }
  }

  return results;
}

/**
 * 从 NPM 相关交易的 receipt 中解析 tokenId（优先 Transfer）
 */
export async function getTokenIdFromTxHash(
  txHash: string,
  opts: PositionReadOpts & { owner?: string } = {}
): Promise<number | undefined> {
  const { provider, network } = resolveRead(opts);

  const receipt = await provider.getTransactionReceipt(txHash);
  if (!receipt) return undefined;

  const npmAddr = UNISWAP_ADDRESSES[network].positionManager;
  const iface = new ethers.Interface(NonfungiblePositionManagerABI as any);

  const ownerLc = opts.owner?.toLowerCase();
  const npmLc = npmAddr.toLowerCase();

  for (const log of receipt.logs) {
    if (log.address.toLowerCase() !== npmLc) continue;

    try {
      const parsed = iface.parseLog({ data: log.data, topics: log.topics });
      const args: any = parsed?.args ?? {};

      if (parsed?.name === "Transfer" && args?.tokenId != null) {
        if (!ownerLc || String(args?.to)?.toLowerCase() === ownerLc) {
          return Number(args.tokenId);
        }
      }
    } catch {
      // ignore parse errors
    }
  }

  return undefined;
}
