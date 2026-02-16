import { ethers } from "ethers";
import { getPositionManager } from "../config/contracts";
import type { PositionParams, Network } from "../config/types";

// runtime.ts 负责：默认 network / signer / env 读取
import { getWriteCtx } from "../config/runtime";

export type PositionWriteOpts = {
  network?: Network;
  signer?: ethers.Signer;
};

/**
 * 开仓 (mint LP 头寸) — 写操作
 * - signer/network 默认值全部交给 runtime.ts
 * - 你也可以通过 opts 显式覆盖（例如测试用自定义 signer）
 */
export async function openPosition(
  params: PositionParams,
  opts: PositionWriteOpts = {}
) {
  const ctx = getWriteCtx(opts.network);
  const network = opts.network ?? ctx.network;
  const signer = opts.signer ?? ctx.signer;

  const npm = getPositionManager(signer, network);
  const tx = await npm.mint(params);
  return await tx.wait();
}

/**
 * 增加流动性 — 写操作
 */
export async function increaseLiquidity(
  params: {
    tokenId: number;
    amount0Desired: ethers.BigNumberish;
    amount1Desired: ethers.BigNumberish;
    amount0Min: ethers.BigNumberish;
    amount1Min: ethers.BigNumberish;
    deadline: number;
  },
  opts: PositionWriteOpts = {}
) {
  const ctx = getWriteCtx(opts.network);
  const network = opts.network ?? ctx.network;
  const signer = opts.signer ?? ctx.signer;

  const npm = getPositionManager(signer, network);
  const tx = await npm.increaseLiquidity(params);
  return await tx.wait();
}

/**
 * 减少流动性 — 写操作
 */
export async function decreaseLiquidity(
  params: {
    tokenId: number;
    liquidity: ethers.BigNumberish;
    amount0Min: ethers.BigNumberish;
    amount1Min: ethers.BigNumberish;
    deadline: number;
  },
  opts: PositionWriteOpts = {}
) {
  const ctx = getWriteCtx(opts.network);
  const network = opts.network ?? ctx.network;
  const signer = opts.signer ?? ctx.signer;

  const npm = getPositionManager(signer, network);
  const tx = await npm.decreaseLiquidity({
    tokenId: params.tokenId,
    liquidity: params.liquidity,
    amount0Min: params.amount0Min,
    amount1Min: params.amount1Min,
    deadline: params.deadline,
  });
  return await tx.wait();
}

/**
 * 提取手续费 — 写操作
 */
export async function collectFees(
  params: {
    tokenId: number;
    recipient: string;
    amount0Max: ethers.BigNumberish;
    amount1Max: ethers.BigNumberish;
  },
  opts: PositionWriteOpts = {}
) {
  const ctx = getWriteCtx(opts.network);
  const network = opts.network ?? ctx.network;
  const signer = opts.signer ?? ctx.signer;

  const npm = getPositionManager(signer, network);
  const tx = await npm.collect({
    tokenId: params.tokenId,
    recipient: params.recipient,
    amount0Max: params.amount0Max,
    amount1Max: params.amount1Max,
  });
  return await tx.wait();
}
