const uuid = "[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}";
export const wordImagePath = new RegExp("^/api/study/image/(" + uuid + ")$", "i");
export const wordObject = new RegExp("^study-words/[a-z0-9_-]+/(" + uuid + ")\\.webp$", "i");

export function wordImageKey(owner: string, id: string) {
  const key = "study-words/" + owner + "/" + id + ".webp";
  if (!wordObject.test(key)) throw Error("Mã ảnh không hợp lệ.");
  return key;
}
