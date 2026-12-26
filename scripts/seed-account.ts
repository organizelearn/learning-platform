import "dotenv/config";
import { auth } from "@/lib/auth";
import { getDbUnfiltered } from "@/lib/db";

/**
 * Creates the single account.
 *
 * `auth.api.signUpEmail()` cannot be used: server-side calls run the same
 * handler as HTTP, so `disableSignUp: true` rejects them too. Going through
 * `auth.$context` uses Better Auth's own password hasher, which matters — a
 * hand-rolled hash with different KDF parameters produces an account that
 * exists but can never sign in.
 */
async function main() {
  const email = process.env.SEED_EMAIL;
  const password = process.env.SEED_PASSWORD;

  if (!email || !password) {
    console.error("Thiếu SEED_EMAIL hoặc SEED_PASSWORD trong .env");
    process.exit(1);
  }
  if (password.length < 12) {
    console.error("SEED_PASSWORD phải dài ít nhất 12 ký tự.");
    process.exit(1);
  }

  const db = getDbUnfiltered();
  const existing = await db.user.findUnique({ where: { email } });
  const count = await db.user.count();
  const owner = process.env.STUDY_OWNER_ID?.trim();
  if (count > 1 || (count === 1 && (!existing || existing.id !== owner)) || (!count && owner)) {
    throw new Error("Kiểm tra lại chủ tài khoản trước khi seed. Không thay đổi dữ liệu.");
  }

  if (existing) {
    const ctx = await auth.$context;
    await db.account.updateMany({
      where: { userId: existing.id, providerId: "credential" },
      data: { password: await ctx.password.hash(password) },
    });
    console.log(`Đã cập nhật mật khẩu cho ${email}.`);
    return;
  }

  const ctx = await auth.$context;
  const user = await ctx.internalAdapter.createUser({
    email,
    name: email.split("@")[0],
    emailVerified: true,
  });

  await ctx.internalAdapter.linkAccount({
    userId: user.id,
    providerId: "credential",
    accountId: user.id,
    password: await ctx.password.hash(password),
  });

  console.log(`Đã tạo tài khoản. Đặt STUDY_OWNER_ID thành ${user.id} trước khi đăng nhập.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .then(() => process.exit(0));
