/** WebCrypto signs ECDSA as raw `r || s`; a passkey signs in ASN.1 DER. This turns the first into the second. */
export function p1363ToDer(raw: Uint8Array): Uint8Array<ArrayBuffer> {
  const integer = (limb: Uint8Array): ReadonlyArray<number> => {
    const bytes = [...limb.subarray(Math.max(0, limb.findIndex((b) => b !== 0)))];
    const value = bytes[0]! >= 0x80 ? [0, ...bytes] : bytes;
    return [0x02, value.length, ...value];
  };
  const body = [...integer(raw.subarray(0, 32)), ...integer(raw.subarray(32))];
  return new Uint8Array([0x30, body.length, ...body]);
}
