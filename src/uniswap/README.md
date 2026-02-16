# Uniswap V3 插件

这个插件提供了完整的 Uniswap V3 功能，包括池子创建、读取、交换和流动性管理。

## 功能特性

### 1. 池子管理 (Pool Actions)
- **创建池子**: `createPool()` - 创建新的 Uniswap V3 池子
- **计算池子地址**: `computePoolAddress()` - 使用 CREATE2 计算池子地址
- **检查池子存在**: `poolExists()` - 检查池子是否已存在
- **获取池子信息**: `getPoolInfo()` - 获取池子的详细信息
- **价格计算**: `calculateInitialPrice()`, `tickToPrice()`, `priceToTick()`

### 2. 池子读取 (Pool Reader)
- **读取 slot0**: `getSlot0()` - 获取池子的当前状态
- **获取流动性**: `getLiquidity()` - 获取当前总流动性
- **计算 TWAP**: `getTwap()` - 计算时间加权平均价格
- **计算 HML**: `getHarmonicMeanLiquidity()` - 计算调和平均流动性

### 3. 流动性管理 (Position Actions)
- **开仓**: `openPosition()` - 创建新的流动性头寸
- **增加流动性**: `increaseLiquidity()` - 向现有头寸添加流动性
- **减少流动性**: `decreaseLiquidity()` - 从头寸中移除流动性
- **提取手续费**: `collectFees()` - 提取累积的手续费
- **查询头寸**: `getPositionInfo()` - 获取头寸详细信息

### 4. 交换 (Swap Actions)
- **单路径交换**: `swapExactInputSingle()` - 给定输入数量的交换
- **单路径交换**: `swapExactOutputSingle()` - 给定输出数量的交换

## 环境配置

创建 `.env` 文件并配置以下变量：

```bash
# 钱包配置
EVM_PRIVATE_KEY=0xYOUR_PRIVATE_KEY_HERE

# Base Sepolia 测试网
ETHEREUM_PROVIDER_BASESEPOLIA=https://base-sepolia.g.alchemy.com/v2/YOUR_API_KEY
CHAIN_ID_BASESEPOLIA=84532

# Uniswap V3 合约地址 (Base Sepolia)
UNISWAP_V3_FACTORY_BASESEPOLIA=0x33128a8fC17869897dcE68Ed026d694621f6FDfD
WETH_SEPOLIA=0x4200000000000000000000000000000000000006
NONFUNGIBLE_POSITION_MANAGER_SEPOLIA=0x03a520b4C90dA4Bc0e8F4a56D8D709A0c8Bc179d8
SWAP_ROUTER_V3_SEPOLIA=0x2626664c2603336E57B271c5C0b26F421741e481
UNIVERSAL_ROUTER_SEPOLIA=0x198EF79F1F515F02dE9f0A4f031d5e7bCe3ccB63
QUOTER_V2_SEPOLIA=0x3d4e44Eb1374240CE5F1B871ab261CD16335B76a

# 测试代币地址
TOKEN0_ADDRESS=0x4200000000000000000000000000000000000006  # WETH
TOKEN1_ADDRESS=0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913  # USDC
```

## 使用示例

### 创建新池子

```typescript
import { createPool, calculateInitialPrice } from "../plugins/uniswap";

// 计算初始价格 (1 WETH = 2000 USDC)
const initialPrice = 2000;
const sqrtPriceX96 = calculateInitialPrice(initialPrice, 18, 6);

// 创建池子
const receipt = await createPool(wallet, "baseSepolia", {
  token0: "0x4200000000000000000000000000000000000006", // WETH
  token1: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", // USDC
  fee: 3000, // 0.3%
  sqrtPriceX96: sqrtPriceX96
});
```

### 检查池子是否存在

```typescript
import { computePoolAddress, poolExists } from "../plugins/uniswap";

const factoryAddress = "0x33128a8fC17869897dcE68Ed026d694621f6FDfD";
const poolAddress = computePoolAddress(factoryAddress, token0, token1, 3000);
const exists = await poolExists(provider, poolAddress);
```

### 读取池子信息

```typescript
import { getPoolInfo, getSlot0 } from "../plugins/uniswap";

const poolInfo = await getPoolInfo(provider, poolAddress);
const slot0 = await getSlot0(poolAddress, provider);
```

## 费用等级

Uniswap V3 支持以下费用等级：
- **500** = 0.05% (稳定币对)
- **3000** = 0.3% (常见交易对)
- **10000** = 1% (长尾资产)

## 注意事项

1. **创建池子需要 Gas 费用**: 确保钱包有足够的 ETH 支付 gas
2. **代币地址排序**: token0 必须小于 token1 (按地址排序)
3. **初始价格**: 需要合理设置初始价格，避免价格冲击
4. **测试网代币**: 在 Base Sepolia 上需要测试代币，可以从水龙头获取

## 运行测试

```bash
# 运行完整的 Uniswap 测试
npx tsx src/tests/testUniswap.ts
```

测试包括：
1. 检查现有池子
2. 读取池子信息
3. 创建新池子 (需要取消注释)
4. 流动性管理
5. 交换功能

