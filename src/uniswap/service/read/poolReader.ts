import { ethers } from "ethers";
import { getPoolContract, getErc20Contract } from "../config/contracts";
import type { Network } from "../config/types";

// runtime.ts 负责：默认 network / provider / env 读取
import { getReadCtx } from "../config/runtime";

export type PoolReadOpts = {
  network?: Network;
  provider?: ethers.Provider; // 可选覆盖（测试/特殊场景）
};

function resolveRead(opts: PoolReadOpts) {
  const ctx = getReadCtx(opts.network);
  return {
    network: opts.network ?? ctx.network,
    provider: opts.provider ?? ctx.provider,
  };
}

/**
 * 读取 slot0 状态
 */
export async function getSlot0(poolAddress: string, opts: PoolReadOpts = {}) {
  const { provider } = resolveRead(opts);

  const pool = getPoolContract(poolAddress, provider);
  const slot0 = await pool.slot0();

  return {
    sqrtPriceX96: slot0[0],
    tick: slot0[1],
    observationIndex: slot0[2],
    observationCardinality: slot0[3],
    observationCardinalityNext: slot0[4],
    feeProtocol: slot0[5],
    unlocked: slot0[6],
  };
}

/**
 * 获取池子的基本信息
 * 使用 poolReader 中的函数避免重复
 */
export async function getPoolInfo(poolAddress: string, opts: PoolReadOpts = {}) {
  const { provider } = resolveRead(opts);

  const pool = getPoolContract(poolAddress, provider);

  try {
    const [
      token0,
      token1,
      fee,
      tickSpacing,
      maxLiquidityPerTick,
      liquidity,
      slot0,
    ] = await Promise.all([
      pool.token0(),
      pool.token1(),
      pool.fee(),
      pool.tickSpacing(),
      pool.maxLiquidityPerTick(),
      pool.liquidity(),
      pool.slot0(),
    ]);

    return {
      token0,
      token1,
      fee: Number(fee),
      tickSpacing: Number(tickSpacing),
      maxLiquidityPerTick,
      liquidity,
      slot0: {
        sqrtPriceX96: slot0[0],
        tick: Number(slot0[1]),
        observationIndex: Number(slot0[2]),
        observationCardinality: Number(slot0[3]),
        observationCardinalityNext: Number(slot0[4]),
        feeProtocol: Number(slot0[5]),
        unlocked: slot0[6],
      },
    };
  } catch (error) {
    throw new Error(`Failed to get pool info: ${error}`);
  }
}

/**
 * 获取当前总流动性
 */
export async function getLiquidity(poolAddress: string, opts: PoolReadOpts = {}) {
  const { provider } = resolveRead(opts);

  const pool = getPoolContract(poolAddress, provider);
  const liquidity = await pool.liquidity();

  return { liquidity };
}

/**
 * 计算指定窗口的 TWAP (时间加权平均价格)
 */
export async function getTwap(
  poolAddress: string,
  windowSec: number,
  opts: PoolReadOpts = {}
) {
  const { provider } = resolveRead(opts);

  const pool = getPoolContract(poolAddress, provider);
  const [tickCumulatives] = await pool.observe([windowSec, 0]);

  const tickDelta = tickCumulatives[1] - tickCumulatives[0];
  const avgTick = Number(tickDelta) / windowSec;
  const price = Math.pow(1.0001, avgTick); // 近似公式: price = 1.0001^tick

  return { twapTick: avgTick, twapPrice: price };
}

/**
 * 计算指定窗口的调和平均流动性 (HML)
 */
export async function getHarmonicMeanLiquidity(
  poolAddress: string,
  windowSec: number,
  opts: PoolReadOpts = {}
) {
  const { provider } = resolveRead(opts);

  const pool = getPoolContract(poolAddress, provider);
  const [, secondsPerLiquidityCumulativeX128s] = await pool.observe([windowSec, 0]);

  const delta =
    BigInt(secondsPerLiquidityCumulativeX128s[1]) -
    BigInt(secondsPerLiquidityCumulativeX128s[0]);

  // HML = Δt * 2^128 / ΔSPL
  const hml = (BigInt(windowSec) << 128n) / delta;

  return { hml };
}

/**
 * 综合特征：多窗口 TWAP + HML
 */
export async function getPoolFeatures(
  poolAddress: string,
  windows: number[],
  opts: PoolReadOpts = {}
) {
  const { provider } = resolveRead(opts);

  const twaps: Record<number, number> = {};
  const hmls: Record<number, bigint> = {};

  for (const w of windows) {
    const twap = await getTwap(poolAddress, w, { provider });
    const hml = await getHarmonicMeanLiquidity(poolAddress, w, { provider });
    twaps[w] = twap.twapPrice;
    hmls[w] = hml.hml;
  }

  return { twaps, hmls };
}

/**
 * 使用 sqrtPriceX96 与 token 小数位计算精确现价
 * 返回 token1 per token0 与其倒数 token0 per token1
 */
export function computePriceFromSqrt(
  sqrtPriceX96: bigint,
  decimals0: number,
  decimals1: number
): { price1Per0: number; price0Per1: number } {
  if (sqrtPriceX96 === 0n) {
    return { price1Per0: 0, price0Per1: 0 };
  }

  const sqrt = Number(sqrtPriceX96) / 2 ** 96;
  const price1Per0 = (sqrt ** 2) * 10 ** (decimals0 - decimals1);
  const price0Per1 = 1 / price1Per0;

  return { price1Per0, price0Per1 };
}

/**
 * 精确读取池子的现价（考虑 token decimals 且方向为 token1/token0）
 */
export async function getSpotPrice(poolAddress: string, opts: PoolReadOpts = {}) {
  const { provider } = resolveRead(opts);

  const pool = getPoolContract(poolAddress, provider);

  const [token0, token1, slot0] = await Promise.all([
    pool.token0(),
    pool.token1(),
    pool.slot0(),
  ]);

  const [dec0, dec1] = await Promise.all([
    getErc20Contract(token0, provider).decimals(),
    getErc20Contract(token1, provider).decimals(),
  ]);

  const sqrtPriceX96 = BigInt(slot0[0]);
  const { price1Per0, price0Per1 } = computePriceFromSqrt(
    sqrtPriceX96,
    Number(dec0),
    Number(dec1)
  );

  return {
    token0,
    token1,
    decimals0: Number(dec0),
    decimals1: Number(dec1),
    sqrtPriceX96,
    price1Per0,
    price0Per1,
  };
}
