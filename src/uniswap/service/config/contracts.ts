import { ethers } from "ethers";
import UniswapV3PoolABI from "../../abis/UniswapV3Pool.json";
import NonfungiblePositionManagerABI from "../../abis/NonfungiblePositionManager.json";
// Removed V3 ABI; using Router02 only
import SwapRouter02ABI from "../../abis/SwapRouter02.json";
import ERC20ABI from "../../abis/ERC20.json";
import WETHABI from "../../abis/WETH.json";
import { UNISWAP_ADDRESSES } from "./addresses";
import { Network } from "./types";

/**
 * 获取 UniswapV3Pool 合约实例
 */
export function getPoolContract(
  poolAddress: string,
  providerOrSigner: ethers.Provider | ethers.Signer
) {
  return new ethers.Contract(poolAddress, UniswapV3PoolABI, providerOrSigner);
}


/**
 * 获取 NonfungiblePositionManager 合约实例
 */
export function getPositionManager(providerOrSigner: ethers.Provider | ethers.Signer, network: Network) {
  return new ethers.Contract(
    UNISWAP_ADDRESSES[network].positionManager,
    NonfungiblePositionManagerABI,
    providerOrSigner
  );
}

/**
 * 获取 SwapRouter 合约实例
 */
// Removed getSwapRouterV3

/** 获取 SwapRouter02 合约实例（与当前 routerV3 地址共用） */
export function getSwapRouter02(providerOrSigner: ethers.Provider | ethers.Signer, network: Network) {
  const addresses = UNISWAP_ADDRESSES[network] as any;
  const address = addresses.router02 || addresses.routerV3;
  return new ethers.Contract(address, SwapRouter02ABI, providerOrSigner);
}

/** 获取 ERC20 合约实例（仅基础方法，如 decimals/approve/allowance/transferFrom） */
export function getErc20Contract(
  tokenAddress: string,
  providerOrSigner: ethers.Provider | ethers.Signer
) {
  return new ethers.Contract(tokenAddress, ERC20ABI, providerOrSigner);
}

/** 获取 WETH 合约实例 */
export function getWethContract(
  providerOrSigner: ethers.Provider | ethers.Signer,
  network: Network
) {
  return new ethers.Contract(UNISWAP_ADDRESSES[network].weth, WETHABI, providerOrSigner);
}
