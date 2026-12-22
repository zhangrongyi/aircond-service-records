/** 建立第一个老板账号。密码在终端输入，不会显示，也不会留在命令记录里。 */
import readline from "node:readline";
import { createUser } from "../src/lib/users";
import { AppError } from "../src/lib/errors";

try { process.loadEnvFile(".env"); } catch { /* .env 是可选的 */ }
const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
let hide = false;
const out = rl as unknown as { _writeToOutput: (s: string) => void };
const write = out._writeToOutput.bind(rl);
out._writeToOutput = (s) => { if (!hide || /[\r\n]/.test(s)) write(s); };
const ask = (q: string, secret = false) => new Promise<string>((done) => { rl.question(q, (a) => { hide = false; if (secret) console.log(); done(a); }); hide = secret; });

(async () => {
  const name = await ask("姓名: ");
  const username = await ask("用户名（英文或数字）: ");
  const password = await ask("密码（至少 10 个字符）: ", true);
  if (password !== await ask("再输入一次密码: ", true)) throw new Error("两次密码不一致");
  createUser(null, { name, username, password, role: "owner" });
  console.log(`已建立老板账号：${username.toLowerCase()}`);
})().catch((e) => {
  const text: Record<string, string> = { weak_password: "密码至少需要 10 个字符", username_taken: "这个用户名已被使用" };
  console.error(e instanceof AppError ? text[e.code] ?? e.code : e.message); process.exitCode = 1;
}).finally(() => rl.close());
