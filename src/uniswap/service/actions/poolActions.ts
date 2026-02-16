import { ethers } from "ethers";
import type { Network } from "../config/types";
import { UNISWAP_ADDRESSES } from "../config/addresses";

// runtime.ts 负责：默认 network / provider / signer / env 读取
import { getReadCtx, getWriteCtx } from "../config/runtime";

export type PoolActionReadOpts = {
  network?: Network;
  provider?: ethers.Provider;
};

export type PoolActionWriteOpts = PoolActionReadOpts & {
  signer?: ethers.Signer;
};

/**
 * 创建新的 Uniswap V3 池子（写操作）
 * - signer/network/provider 默认值全部交给 runtime.ts
 * - 你也可以通过 opts 显式覆盖（例如测试用不同 provider）
 */
export async function createPool(
  params: { token0: string; token1: string; fee: number },
  opts: PoolActionWriteOpts = {}
): Promise<{ receipt: ethers.ContractTransactionReceipt; poolAddress: string; network: Network }> {
  const ctx = opts.network ? getWriteCtx(opts.network) : getWriteCtx(); // runtime 决定默认 network/provider/signer
  const network = opts.network ?? ctx.network;
  const signer = opts.signer ?? ctx.signer;

  const factoryAddress = UNISWAP_ADDRESSES[network].factory;
  const factoryABI = [
    "function createPool(address tokenA, address tokenB, uint24 fee) external returns (address pool)",
    "function getPool(address tokenA, address tokenB, uint24 fee) external view returns (address pool)",
  ];

  const factory = new ethers.Contract(factoryAddress, factoryABI, signer);

  const tx = await factory.createPool(params.token0, params.token1, params.fee);
  const receipt = await tx.wait();

  const poolAddress = await factory.getPool(params.token0, params.token1, params.fee);

  return { receipt, poolAddress, network };
}

/**
 * 计算池子地址（无需创建池子）
 * 使用 Uniswap V3 的 CREATE2 地址计算
 */
export function computePoolAddress(
  factoryAddress: string,
  token0: string,
  token1: string,
  fee: number
): string {
  const [tokenA, tokenB] =
    token0.toLowerCase() < token1.toLowerCase() ? [token0, token1] : [token1, token0];

  const salt = ethers.keccak256(
    ethers.AbiCoder.defaultAbiCoder().encode(["address", "address", "uint24"], [tokenA, tokenB, fee])
  );

  const initCodeHash = "0xe34f199b19b2b4f47f68442619d555527d244f78a3297ea89325f843f87b8b54";

  return ethers.getCreate2Address(factoryAddress, salt, initCodeHash);
}

/**
 * 检查池子是否已存在（只读）
 * - provider/network 默认值交给 runtime.ts
 */
export async function poolExists(
  poolAddress: string,
  opts: PoolActionReadOpts = {}
): Promise<boolean> {
  try {
    const provider = opts.provider ?? getReadCtx(opts.network).provider;
    const code = await provider.getCode(poolAddress);
    return code !== "0x";
  } catch {
    return false;
  }
}

/**
 * 使用配置的地址计算池子地址
 * - network 默认值交给 runtime.ts
 */
export function computePoolAddressFromConfig(
  token0: string,
  token1: string,
  fee: number,
  network?: Network
): string {
  const n = network ?? getReadCtx().network;
  const factoryAddress = UNISWAP_ADDRESSES[n].factory;
  return computePoolAddress(factoryAddress, token0, token1, fee);
}

/**
 * 计算初始价格 (sqrtPriceX96)
 * 基于 token0/token1 的价格比例
 */
export function calculateInitialPrice(
  price: number, // token1/token0 的价格比例
  token0Decimals: number = 18,
  token1Decimals: number = 18
): bigint {
  const adjustedPrice = price * Math.pow(10, token0Decimals - token1Decimals);
  const sqrtPrice = Math.sqrt(adjustedPrice);
  return BigInt(Math.floor(sqrtPrice * Math.pow(2, 96)));
}

export function tickToPrice(tick: number): number {
  return Math.pow(1.0001, tick);
}

export function priceToTick(price: number): number {
  return Math.floor(Math.log(price) / Math.log(1.0001));
}
