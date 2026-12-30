// A set's text as it is stored: compressed, in base64, as a table holds no bytes. Icons are mostly SVG, which gets some
// four times smaller.

import { promisify } from "node:util";
import { gunzip, gzip } from "node:zlib";

const compress = promisify(gzip);
const expand = promisify(gunzip);

export async function packed(text: string): Promise<string> {
	return (await compress(text)).toString("base64");
}

export async function unpacked(data: string): Promise<string> {
	return (await expand(Buffer.from(data, "base64"))).toString();
}
