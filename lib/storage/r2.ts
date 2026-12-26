import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { StorageDriver, UploadTarget } from "./index";

let client: S3Client | null = null;

function s3() {
  if (client) return client;
  const account = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;

  if (!account || !accessKeyId || !secretAccessKey) {
    throw new Error(
      "Thiếu cấu hình R2. Cần R2_ACCOUNT_ID, R2_ACCESS_KEY_ID và R2_SECRET_ACCESS_KEY."
    );
  }

  client = new S3Client({
    region: "auto",
    endpoint: `https://${account}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey },
  });
  return client;
}

function bucket() {
  const b = process.env.R2_BUCKET;
  if (!b) throw new Error("Thiếu R2_BUCKET.");
  return b;
}

/**
 * The bucket stays private. Bytes go browser -> R2 directly via presigned PUT,
 * so uploads never consume a serverless invocation's memory or body limit.
 */
export const r2Driver: StorageDriver = {
  name: "r2",

  async createUploadTarget({ key, contentType, maxBytes }): Promise<UploadTarget> {
    const url = await getSignedUrl(
      s3(),
      new PutObjectCommand({ Bucket: bucket(), Key: key, ContentType: contentType, ContentLength: maxBytes }),
      { expiresIn: 600 }
    );
    return { url, method: "PUT", headers: { "content-type": contentType } };
  },

  async createReadUrl(key, ttlSeconds) {
    return getSignedUrl(s3(), new GetObjectCommand({ Bucket: bucket(), Key: key }), {
      expiresIn: ttlSeconds,
    });
  },

  async read(key) {
    try {
      const res = await s3().send(new GetObjectCommand({ Bucket: bucket(), Key: key }));
      return res.Body?.transformToWebStream() ?? null;
    } catch (e) {
      if ((e as Error).name === "NoSuchKey") return null;
      throw e;
    }
  },

  async write(key, data) {
    await s3().send(new PutObjectCommand({ Bucket: bucket(), Key: key, Body: data }));
  },

  async delete(key) {
    await s3().send(new DeleteObjectCommand({ Bucket: bucket(), Key: key }));
  },
};
