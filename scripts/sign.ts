import { createPrivateKey, sign, verify } from "node:crypto";
const { CATALOG_SIGNING_KEY, RUNNER_TEMP } = process.env;
if (!CATALOG_SIGNING_KEY || !RUNNER_TEMP)
  throw new Error("Missing release environment");
const key = createPrivateKey({
  key: Buffer.from(CATALOG_SIGNING_KEY, "base64"),
  type: "pkcs8",
  format: "der",
});
const payload = await Bun.file(RUNNER_TEMP + "/catalog.json").text();
const signature = sign(null, Buffer.from(payload), key);
if (
  !verify(
    null,
    Buffer.from(payload),
    await Bun.file("catalog.pub").text(),
    signature,
  )
)
  throw new Error("Incorrect signing key");
await Bun.write(
  RUNNER_TEMP + "/signed.json",
  JSON.stringify({ payload, signature: signature.toString("base64") }),
);
