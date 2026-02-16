/**
 * 单路径交换（给定输入数量）
 * tokenIn -> tokenOut
 */
// Removed V3 single-call variant; using Router02 only

/**
 * 非结构化参数版 exactInputSingle（某些部署可能仅支持此签名）
 */
// Removed V3 flat variant

// 编码多跳 path: tokenIn (20) + fee (3) + tokenOut (20) ；单跳同理
export function encodePath(tokens: string[], fees: number[]): string {
    if (tokens.length !== fees.length + 1) {
      throw new Error(`encodePath: tokens.length must be fees.length + 1`);
    }
    const parts: string[] = [];
    for (let i = 0; i < fees.length; i++) {
      parts.push(tokens[i].toLowerCase());
      const feeHex = fees[i].toString(16).padStart(6, "0");
      parts.push("0x" + feeHex); // We'll strip 0x in join
    }
    parts.push(tokens[tokens.length - 1].toLowerCase());
    // join without 0x and pack
    const hex =
      "0x" +
      parts
        .map((p, idx) => (idx % 2 === 1 ? p.slice(2) : p.replace(/^0x/, "")))
        .join("");
    return hex;
  }