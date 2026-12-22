import { createPrivateKey, sign, verify } from "node:crypto";
const { CATALOG_SIGNING_KEY, RUNNER_TEMP } = process.env;
if (!CATALOG_SIGNING_KEY || !RUNNER_TEMP)
  throw new Error("Missing release environment");
const key = createPrivateKey({
  key: Buffer.from(CATALOG_SIGNING_KEY, "base64"),
  type: "pkcs8",
  format: "der",
});
const publicKey = await Bun.file("catalog.pub").text();
for (const name of ["catalog.json", "catalog-v2.json"]) {
  const payload = await Bun.file(RUNNER_TEMP + "/" + name).text();
  const signature = sign(null, Buffer.from(payload), key);
  if (!verify(null, Buffer.from(payload), publicKey, signature))
    throw new Error("Incorrect signing key");
  await Bun.write(
    RUNNER_TEMP + "/signed/" + name,
    JSON.stringify({ payload, signature: signature.toString("base64") }),
  );
}
