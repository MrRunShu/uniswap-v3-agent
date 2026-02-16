import { ethers } from "ethers";
import { UNISWAP_ADDRESSES } from "../config/addresses";
import { getErc20Contract, getWethContract } from "../config/contracts";
import type { Network } from "../config/types";

// runtime.ts 负责：默认 network / provider / signer / env 读取
import { getWriteCtx } from "../config/runtime";

export type AssetWriteOpts = {
  network?: Network;
  signer?: ethers.Signer;
  provider?: ethers.Provider;
};

export type EnsureWethOptions = {
  autoWrap?: boolean; // default false
  wrapBufferBps?: number; // default 0-50
  maxWrapWei?: bigint; // optional cap
};

/**
 * 确保账户 WETH 余额 >= neededWei
 * - 不再要求外部传 signer/provider
 * - network/provider/signer 的默认值全部交给 runtime.ts
 * - 允许 opts 显式覆盖（用于测试/特殊场景）
 */
export async function ensureWethBalance(
  neededWei: bigint,
  opts: EnsureWethOptions = {},
  write: AssetWriteOpts = {}
): Promise<{
  ok: boolean;
  wrappedWei: bigint;
  ethBefore: bigint;
  wethBefore: bigint;
  ethAfter?: bigint;
  wethAfter?: bigint;
  reason?: string;
}> {
  const ctx = getWriteCtx(write.network);
  const network = write.network ?? ctx.network;
  const signer = write.signer ?? ctx.signer;
  const provider = write.provider ?? ctx.provider;

  const addr = await signer.getAddress();
  const weth = UNISWAP_ADDRESSES[network].weth;

  const wethCtr = getWethContract(signer, network);

  const [ethBefore, wethBefore] = await Promise.all([
    provider.getBalance(addr),
    getErc20Contract(weth, provider).balanceOf(addr),
  ]);

  if (wethBefore >= neededWei) {
    return { ok: true, wrappedWei: 0n, ethBefore, wethBefore };
  }

  const deficit = neededWei - wethBefore;
  const buffer = (deficit * BigInt(opts.wrapBufferBps ?? 0)) / 10000n;
  const wrapWei = deficit + buffer;

  if (opts.maxWrapWei && wrapWei > opts.maxWrapWei) {
    return { ok: false, wrappedWei: 0n, ethBefore, wethBefore, reason: "wrap exceeds cap" };
  }

  if (!opts.autoWrap) {
    return { ok: false, wrappedWei: wrapWei, ethBefore, wethBefore, reason: "autoWrap disabled" };
  }

  if (ethBefore < wrapWei) {
    return { ok: false, wrappedWei: 0n, ethBefore, wethBefore, reason: "insufficient ETH to wrap" };
  }

  const tx = await wethCtr.deposit({ value: wrapWei });
  await tx.wait();

  const [ethAfter, wethAfter] = await Promise.all([
    provider.getBalance(addr),
    getErc20Contract(weth, provider).balanceOf(addr),
  ]);

  return { ok: true, wrappedWei: wrapWei, ethBefore, wethBefore, ethAfter, wethAfter };
}

/**
 * 确保 allowance >= minAmount
 * - 不再要求外部传 signer
 * - network/signer/provider 默认值交给 runtime.ts
 * - 允许 write opts 覆盖（测试/特殊场景）
 */
export async function ensureAllowance(
  token: string,
  spender: string,
  minAmount: bigint,
  write: AssetWriteOpts = {}
): Promise<{ approved: boolean; pre: bigint; post?: bigint }> {
  const ctx = getWriteCtx(write.network);
  const signer = write.signer ?? ctx.signer;

  const addr = await signer.getAddress();
  const ctr = getErc20Contract(token, signer);

  const pre: bigint = await ctr.allowance(addr, spender);
  if (pre >= minAmount) return { approved: true, pre };

  const tx = await ctr.approve(spender, minAmount);
  await tx.wait();

  const post: bigint = await ctr.allowance(addr, spender);
  return { approved: post >= minAmount, pre, post };
}
