import { ethers } from "ethers";
import { getSwapRouter02 } from "../config/contracts";
import type { Network, SwapParams } from "../config/types";
import { encodePath } from "../utils/pathEncoding";

// runtime.ts 负责：默认 network / signer / env 读取
import { getWriteCtx } from "../config/runtime";

export type SwapWriteOpts = {
  network?: Network;
  signer?: ethers.Signer;
};

/**
 * 单跳 swap — 写操作（Router02: exactInputSingle）
 * - signer/network 默认值全部交给 runtime.ts
 * - 你也可以通过 opts 显式覆盖（例如测试用自定义 signer）
 */
export async function swapExactInputSingleV02(
  params: SwapParams & {
    amountIn: ethers.BigNumberish;
    amountOutMinimum: ethers.BigNumberish;
  },
  opts: SwapWriteOpts = {}
) {
  const ctx = getWriteCtx(opts.network);
  const network = opts.network ?? ctx.network;
  const signer = opts.signer ?? ctx.signer;

  const router = getSwapRouter02(signer, network);

  const tx = await (router as any).exactInputSingle({
    tokenIn: params.tokenIn,
    tokenOut: params.tokenOut,
    fee: params.fee,
    recipient: params.recipient,
    amountIn: params.amountIn,
    amountOutMinimum: params.amountOutMinimum,
    sqrtPriceLimitX96: params.sqrtPriceLimitX96 ?? 0,
  });

  return await tx.wait();
}

/**
 * 多跳 swap — 写操作（Router02: exactInput）
 * - signer/network 默认值全部交给 runtime.ts
 * - 你也可以通过 opts 显式覆盖（例如测试用自定义 signer）
 */
export async function swapExactInputPathV02(
  params: {
    tokens: string[];
    fees: number[];
    recipient: string;
    amountIn: ethers.BigNumberish;
    amountOutMinimum: ethers.BigNumberish;
  },
  opts: SwapWriteOpts = {}
) {
  const ctx = getWriteCtx(opts.network);
  const network = opts.network ?? ctx.network;
  const signer = opts.signer ?? ctx.signer;

  const router = getSwapRouter02(signer, network);
  const path = encodePath(params.tokens, params.fees);

  const tx = await (router as any).exactInput({
    path,
    recipient: params.recipient,
    amountIn: params.amountIn,
    amountOutMinimum: params.amountOutMinimum,
  });

  return await tx.wait();
}
