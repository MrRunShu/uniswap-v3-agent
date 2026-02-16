export const UNISWAP_ADDRESSES = {
  base: {
    chainId: Number(process.env.CHAIN_ID_BASE),
    rpcUrl: process.env.ETHEREUM_PROVIDER_BASE!,
    weth: process.env.WETH_BASE!,
    usdc: process.env.USDC_BASE!,
    factory: process.env.UNISWAP_V3_FACTORY_BASE!,
    positionManager: process.env.NONFUNGIBLE_POSITION_MANAGER!,
    router02: process.env.SwapRouter02!,
    universalRouter: process.env.UNIVERSAL_ROUTER!,
    quoter: process.env.QUOTER_V2!, // 可选，用来查询报价
  },
  baseSepolia: {
    chainId: Number(process.env.CHAIN_ID_BASESEPOLIA),
    rpcUrl: process.env.ETHEREUM_PROVIDER_BASESEPOLIA!,
    weth: process.env.WETH_BASESEPOLIA!,
    usdc: process.env.USDC_BASESEPOLIA!,
    factory: process.env.UNISWAP_V3_FACTORY_BASESEPOLIA!,
    positionManager: process.env.NONFUNGIBLE_POSITION_MANAGER_SEPOLIA!,
    router02: process.env.SwapRouter02_SEPOLIA!,
    universalRouter: process.env.UNIVERSAL_ROUTER_SEPOLIA!,
    quoter: process.env.QUOTER_V2_SEPOLIA!,
  },
};
