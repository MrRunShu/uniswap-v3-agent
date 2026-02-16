import { ethers } from "ethers";

// 公共类型定义
export type Network = "base" | "baseSepolia";
export type RunMode = "test" | "prod";

export interface SwapParams {
  tokenIn: string;
  tokenOut: string;
  fee: number;
  recipient: string;
  deadline?: number;
  sqrtPriceLimitX96?: ethers.BigNumberish;
}

export interface PositionParams {
  token0: string;
  token1: string;
  fee: number;
  tickLower: number;
  tickUpper: number;
  amount0Desired: ethers.BigNumberish;
  amount1Desired: ethers.BigNumberish;
  amount0Min: ethers.BigNumberish;
  amount1Min: ethers.BigNumberish;
  recipient: string;
  deadline: number;
}


