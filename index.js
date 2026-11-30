require("dotenv").config();

const { Telegraf, Markup } = require("telegraf");
const fs = require("fs");
const path = require("path");
const os = require("os");
const { execFile } = require("child_process");
const { promisify } = require("util");

const execFileAsync = promisify(execFile);
const BOT_TOKEN = process.env.BOT_TOKEN;
const OWNER_ID = Number(process.env.OWNER_ID || 0);
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || "";
const bot = new Telegraf(BOT_TOKEN || "");

if (!BOT_TOKEN) {
  console.error("❌ BOT_TOKEN belum diisi di file .env");
  process.exit(1);
}
if (!OWNER_ID) {
  console.error("❌ OWNER_ID belum diisi di file .env");
  process.exit(1);
}

const DATA_DIR = path.join(__dirname, "data");
const TMP_DIR = path.join(os.tmpdir(), "telegram-multibot-pro");
const USERS_FILE = path.join(DATA_DIR, "users.json");
const ADMINS_FILE = path.join(DATA_DIR, "admins.json");
const BANNED_FILE = path.join(DATA_DIR, "banned.json");

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(TMP_DIR, { recursive: true });

function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, "utf8")); }
  catch { return fallback; }
}
function writeJson(file, value) {
  fs.writeFileSync(file, JSON.stringify(value, null, 2));
}
function userId(ctx) {
  return Number(ctx.from && ctx.from.id);
}
function isOwner(ctx) {
  return userId(ctx) === OWNER_ID;
}
function isAdmin(ctx) {
  const admins = readJson(ADMINS_FILE, []);
  return isOwner(ctx) || admins.includes(userId(ctx));
}
function saveUser(ctx) {
  if (!ctx.from) return;
  const users = readJson(USERS_FILE, {});
  users[String(ctx.from.id)] = {
    id: ctx.from.id,
    first_name: ctx.from.first_name || "",
    username: ctx.from.username || "",
    last_seen: new Date().toISOString()
  };
  writeJson(USERS_FILE, users);
}

bot.use(async (ctx, next) => {
  saveUser(ctx);
  const banned = readJson(BANNED_FILE, []);
  if (ctx.from && banned.includes(userId(ctx)) && !isOwner(ctx)) {
    if (ctx.chat && ctx.chat.type === "private") {
      await ctx.reply("⛔ Kamu diblokir dari menggunakan bot.");
    }
    return;
  }
  return next();
});

const mainMenu = Markup.keyboard([
  ["👤 Profil", "🏓 Ping"],
  ["🆔 ID Saya", "🕒 Waktu"],
  ["🤖 AI", "🔎 Search"],
  ["🎮 Hiburan", "📚 Bantuan"]
]).resize();

const helpText = `🤖 *TELEGRAM MULTIBOT PRO*

*Umum*
/start - Mulai bot
/menu - Tampilkan menu
/help - Bantuan
/ping - Cek kecepatan bot
/id - ID Telegram
/profile - Profil
/time - Waktu server
/joke - Lelucon
/dadu - Lempar dadu

*AI & pencarian*
/ai pertanyaan - Tanya AI (perlu GEMINI_API_KEY)
/search kata kunci - Cari artikel Wikipedia

*Media*
/sticker - Balas foto dengan /sticker untuk jadi stiker
/download URL - Download media melalui yt-dlp

*Grup (bot harus menjadi admin)*
/welcome on|off - Atur sambutan grup
/mute - Balas pesan anggota untuk membisukan
/unmute - Balas pesan anggota untuk membuka mute
/kick - Balas pesan anggota untuk mengeluarkannya
/ban - Balas pesan anggota untuk memblokirnya dari grup
/unban ID - Buka blokir anggota

*Owner*
/owner - Panel owner
/stats - Statistik bot
/broadcast pesan - Kirim pesan ke pengguna bot
/addadmin ID - Tambah admin bot
/deladmin ID - Hapus admin bot
/banuser ID - Blokir pengguna dari bot
/unbanuser ID - Buka blokir pengguna bot

Catatan: fitur AI memerlukan API key sendiri. Downloader memerlukan yt-dlp dan ffmpeg terpasang di Termux.`;

bot.start(async (ctx) => {
  await ctx.reply(
    `👋 Halo ${ctx.from.first_name || "teman"}!\n\n🤖 Selamat datang di MULTIBOT PRO.\nPilih menu atau ketik /help untuk melihat semua perintah.`,
    mainMenu
  );
});
bot.command("menu", (ctx) => ctx.reply("🤖 MENU MULTIBOT PRO", mainMenu));
bot.command("help", (ctx) => ctx.reply(helpText, { parse_mode: "Markdown" }));
bot.command("ping", async (ctx) => {
  const start = Date.now();
  const msg = await ctx.reply("🏓 Mengukur...");
  await ctx.telegram.editMessageText(ctx.chat.id, msg.message_id, undefined, `🏓 Pong! ${Date.now() - start} ms`);
});
bot.command("id", (ctx) => ctx.reply(`🆔 ID Telegram kamu: ${ctx.from.id}`));
bot.command("profile", (ctx) => {
  const u = ctx.from;
  ctx.reply(`👤 PROFIL\nNama: ${[u.first_name, u.last_name].filter(Boolean).join(" ")}\nUsername: ${u.username ? "@" + u.username : "Tidak ada"}\nID: ${u.id}`);
});
bot.command("time", (ctx) => ctx.reply(`🕒 ${new Date().toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })} WIB`));

bot.hears("👤 Profil", (ctx) => ctx.reply(`👤 Nama: ${ctx.from.first_name}\nID: ${ctx.from.id}\nUsername: ${ctx.from.username ? "@" + ctx.from.username : "-"}`));
bot.hears("🏓 Ping", async (ctx) => {
  const t = Date.now(); const m = await ctx.reply("🏓 ...");
  await ctx.telegram.editMessageText(ctx.chat.id, m.message_id, undefined, `🏓 Pong ${Date.now() - t} ms`);
});
bot.hears("🆔 ID Saya", (ctx) => ctx.reply(`🆔 ID: ${ctx.from.id}`));
bot.hears("🕒 Waktu", (ctx) => ctx.reply(`🕒 ${new Date().toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })} WIB`));
bot.hears("📚 Bantuan", (ctx) => ctx.reply(helpText, { parse_mode: "Markdown" }));
bot.hears("🎮 Hiburan", (ctx) => ctx.reply("🎮 Hiburan:\n/joke\n/dadu\n/tebak\n/suit batu|gunting|kertas"));
bot.hears("🤖 AI", (ctx) => ctx.reply("Ketik /ai diikuti pertanyaanmu. Contoh: /ai jelaskan fotosintesis"));
bot.hears("🔎 Search", (ctx) => ctx.reply("Ketik /search diikuti kata kunci. Contoh: /search tata surya"));

const jokes = [
  "Kenapa komputer suka hujan? Karena ada Windows!",
  "Kenapa ikan hidup di air? Kalau di darat namanya jalan-jalan!",
  "Apa bedanya kamu dan kalender? Kalender punya tanggal, kamu punya masa depan!"
];
bot.command("joke", (ctx) => ctx.reply("😂 " + jokes[Math.floor(Math.random() * jokes.length)]));
bot.command("dadu", (ctx) => ctx.replyWithDice());
bot.command("tebak", (ctx) => {
  const n = Math.floor(Math.random() * 10) + 1;
  ctx.reply(`🎯 Tebak angka 1-10! Kirim jawaban dengan /jawab angka`, {
    reply_markup: { force_reply: true }
  }).then((m) => {
    const games = readJson(path.join(DATA_DIR, "games.json"), {});
    games[String(ctx.from.id)] = n;
    writeJson(path.join(DATA_DIR, "games.json"), games);
  });
});
bot.command("jawab", (ctx) => {
  const guess = Number((ctx.message.text.split(/\s+/)[1] || "").trim());
  const gamesFile = path.join(DATA_DIR, "games.json");
  const games = readJson(gamesFile, {});
  const answer = games[String(ctx.from.id)];
  if (!answer) return ctx.reply("Mulai permainan dengan /tebak dulu.");
  delete games[String(ctx.from.id)];
  writeJson(gamesFile, games);
  if (guess === answer) return ctx.reply("🎉 Benar! Kamu hebat.");
  return ctx.reply(`Belum tepat. Angkanya ${answer}. Coba lagi dengan /tebak.`);
});
bot.command("suit", (ctx) => {
  const choices = ["batu", "gunting", "kertas"];
  const user = (ctx.message.text.split(/\s+/)[1] || "").toLowerCase();
  if (!choices.includes(user)) return ctx.reply("Gunakan: /suit batu, /suit gunting, atau /suit kertas");
  const botChoice = choices[Math.floor(Math.random() * 3)];
  let result = user === botChoice ? "Seri!" :
    ((user === "batu" && botChoice === "gunting") ||
     (user === "gunting" && botChoice === "kertas") ||
     (user === "kertas" && botChoice === "batu")) ? "Kamu menang! 🎉" : "Bot menang!";
  ctx.reply(`Kamu: ${user}\nBot: ${botChoice}\n${result}`);
});

bot.command("search", async (ctx) => {
  const query = ctx.message.text.replace(/^\/search(@\w+)?\s*/i, "").trim();
  if (!query) return ctx.reply("Contoh: /search tata surya");
  try {
    const url = `https://id.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&utf8=1&format=json`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const results = data.query?.search || [];
    if (!results.length) return ctx.reply("Tidak ada hasil. Coba kata kunci lain.");
    const lines = results.slice(0, 5).map((r, i) =>
      `${i + 1}. ${r.title}\nhttps://id.wikipedia.org/wiki/${encodeURIComponent(r.title.replace(/ /g, "_"))}`
    );
    await ctx.reply(`🔎 Hasil pencarian:\n\n${lines.join("\n\n")}`);
  } catch (e) {
    ctx.reply("Pencarian gagal. Coba lagi nanti.");
  }
});

bot.command("ai", async (ctx) => {
  const prompt = ctx.message.text.replace(/^\/ai(@\w+)?\s*/i, "").trim();
  if (!prompt) return ctx.reply("Contoh: /ai buatkan ide bisnis kecil");
  if (!process.env.GEMINI_API_KEY) return ctx.reply("AI belum diaktifkan");
  await ctx.reply("AI sedang berpikir...");
  const models = ["gemini-3.1-flash-lite", "gemini-3-flash-preview", "gemini-3.1-flash-lite-preview", "gemini-flash-lite-latest", "gemini-2.5-flash-lite", "gemini-3.8-flash"];
  let lastError = "";
  for (const model of models) {
    try {
      const res = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent?key=" + process.env.GEMINI_API_KEY, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
      });
      const data = await res.json();
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (text) return ctx.reply(text);
      lastError = JSON.stringify(data).slice(0,300);
      if (!lastError.includes("503") && !lastError.includes("429") && !lastError.includes("404")) break;
    } catch (e) { lastError = e.message; }
  }
  await ctx.reply("AI lagi penuh semua model. Coba lagi 1 menit. Error: " + lastError);
});


    

bot.command("download", async (ctx) => {
  const url = (ctx.message.text.split(/\s+/)[1] || "").trim();
  if (!url || !/^https?:\/\//i.test(url)) return ctx.reply("Contoh: /download https://alamat-video");
  const status = await ctx.reply("📥 Sedang mencoba mengunduh. Tunggu...");
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const output = path.join(TMP_DIR, `${id}.%(ext)s`);
  try {
    await execFileAsync("yt-dlp", ["--no-playlist", "--max-filesize", "45M", "-f", "best[ext=mp4]/best", "-o", output, url], { timeout: 180000 });
    const files = fs.readdirSync(TMP_DIR).filter(f => f.startsWith(id + "."));
    if (!files.length) throw new Error("File hasil unduhan tidak ditemukan.");
    const filePath = path.join(TMP_DIR, files[0]);
    await ctx.replyWithDocument({ source: filePath });
    fs.unlinkSync(filePath);
    await ctx.telegram.deleteMessage(ctx.chat.id, status.message_id).catch(() => {});
  } catch (e) {
    await ctx.telegram.editMessageText(ctx.chat.id, status.message_id, undefined,
      `❌ Download gagal. Pastikan yt-dlp terpasang, URL didukung, dan ukuran file di bawah 45 MB.\nDetail: ${String(e.message).slice(0, 250)}`);
    for (const f of fs.readdirSync(TMP_DIR).filter(f => f.startsWith(id + "."))) {
      try { fs.unlinkSync(path.join(TMP_DIR, f)); } catch {}
    }
  }
});

bot.command("sticker", async (ctx) => {
  const photo = ctx.message.reply_to_message?.photo?.slice(-1)[0] || ctx.message.photo?.slice(-1)[0];
  if (!photo) return ctx.reply("Kirim foto dengan caption /sticker, atau balas foto dengan /sticker.");
  const out = path.join(TMP_DIR, `sticker-${Date.now()}.webp`);
  try {
    const link = await ctx.telegram.getFileLink(photo.file_id);
    const res = await fetch(link.href);
    if (!res.ok) throw new Error("Gagal mengambil foto.");
    const buffer = Buffer.from(await res.arrayBuffer());
    const input = path.join(TMP_DIR, `input-${Date.now()}.jpg`);
    fs.writeFileSync(input, buffer);
    await execFileAsync("ffmpeg", ["-y", "-i", input, "-vf", "scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000", "-vcodec", "libwebp", "-lossless", "1", "-q:v", "80", "-preset", "default", "-an",  out], { timeout: 60000 });
    await ctx.replyWithSticker({ source: out });
    fs.unlinkSync(input); fs.unlinkSync(out);
  } catch (e) {
console.log(e);
    await ctx.reply(`❌ Gagal membuat stiker. Pastikan ffmpeg terpasang.\n${String(e.message).slice(0, 200)}`);
    try { if (fs.existsSync(out)) fs.unlinkSync(out); } catch {}
  }
});

async function groupTarget(ctx) {
  const target = ctx.message.reply_to_message?.from;
  if (!target) {
    await ctx.reply("Perintah ini harus digunakan dengan membalas pesan anggota.");
    return null;
  }
  if (target.is_bot) {
    await ctx.reply("Tidak dapat melakukan tindakan pada bot.");
    return null;
  }
  if (target.id === OWNER_ID) {
    await ctx.reply("Tidak dapat melakukan tindakan pada owner bot.");
    return null;
  }
  return target;
}
async function requireGroupAdmin(ctx) {
  if (!["group", "supergroup"].includes(ctx.chat.type)) {
    await ctx.reply("Perintah ini hanya bisa digunakan di grup.");
    return false;
  }
  try {
    const member = await ctx.telegram.getChatMember(ctx.chat.id, ctx.from.id);
    if (!["creator", "administrator"].includes(member.status) && !isAdmin(ctx)) {
      await ctx.reply("Khusus admin grup atau admin bot.");
      return false;
    }
    return true;
  } catch {
    await ctx.reply("Bot perlu menjadi admin grup untuk menjalankan perintah ini.");
    return false;
  }
}
bot.command("kick", async (ctx) => {
  if (!await requireGroupAdmin(ctx)) return;
  const target = await groupTarget(ctx); if (!target) return;
  try {
    await ctx.telegram.banChatMember(ctx.chat.id, target.id);
    await ctx.telegram.unbanChatMember(ctx.chat.id, target.id);
    ctx.reply(`👢 ${target.first_name} dikeluarkan dari grup.`);
  } catch { ctx.reply("Gagal. Pastikan bot admin dan memiliki izin membatasi anggota."); }
});
bot.command("ban", async (ctx) => {
  if (!await requireGroupAdmin(ctx)) return;
  const target = await groupTarget(ctx); if (!target) return;
  try {
    await ctx.telegram.banChatMember(ctx.chat.id, target.id);
    ctx.reply(`⛔ ${target.first_name} diblokir dari grup.`);
  } catch { ctx.reply("Gagal. Pastikan bot admin dan memiliki izin membatasi anggota."); }
});
bot.command("unban", async (ctx) => {
  if (!await requireGroupAdmin(ctx)) return;
  const id = Number(ctx.message.text.split(/\s+/)[1]);
  if (!id) return ctx.reply("Contoh: /unban 123456789");
  try { await ctx.telegram.unbanChatMember(ctx.chat.id, id); ctx.reply("✅ Blokir grup dibuka."); }
  catch { ctx.reply("Gagal membuka blokir."); }
});
bot.command("mute", async (ctx) => {
  if (!await requireGroupAdmin(ctx)) return;
  const target = await groupTarget(ctx); if (!target) return;
  try {
    await ctx.telegram.restrictChatMember(ctx.chat.id, target.id, {
      permissions: { can_send_messages: false, can_send_audios: false, can_send_documents: false, can_send_photos: false, can_send_videos: false, can_send_polls: false, can_send_other_messages: false, can_add_web_page_previews: false }
    });
    ctx.reply(`🔇 ${target.first_name} dibisukan.`);
  } catch { ctx.reply("Gagal mute. Pastikan bot admin dengan izin membatasi anggota."); }
});
bot.command("unmute", async (ctx) => {
  if (!await requireGroupAdmin(ctx)) return;
  const target = await groupTarget(ctx); if (!target) return;
  try {
    await ctx.telegram.restrictChatMember(ctx.chat.id, target.id, {
      permissions: { can_send_messages: true, can_send_audios: true, can_send_documents: true, can_send_photos: true, can_send_videos: true, can_send_polls: true, can_send_other_messages: true, can_add_web_page_previews: true }
    });
    ctx.reply(`🔊 ${target.first_name} dapat mengirim pesan lagi.`);
  } catch { ctx.reply("Gagal unmute."); }
});

bot.command("welcome", async (ctx) => {
  if (!await requireGroupAdmin(ctx)) return;
  const setting = (ctx.message.text.split(/\s+/)[1] || "").toLowerCase();
  const file = path.join(DATA_DIR, "welcome.json");
  const settings = readJson(file, {});
  if (!["on", "off"].includes(setting)) return ctx.reply("Gunakan /welcome on atau /welcome off");
  settings[String(ctx.chat.id)] = setting === "on";
  writeJson(file, settings);
  ctx.reply(`✅ Welcome grup ${setting === "on" ? "diaktifkan" : "dimatikan"}.`);
});
bot.on("new_chat_members", async (ctx) => {
  const settings = readJson(path.join(DATA_DIR, "welcome.json"), {});
  if (settings[String(ctx.chat.id)] === false) return;
  for (const member of ctx.message.new_chat_members) {
    if (!member.is_bot) await ctx.reply(`👋 Selamat datang ${member.first_name}! Jangan lupa membaca aturan grup.`);
  }
});

bot.command("owner", (ctx) => {
  if (!isAdmin(ctx)) return ctx.reply("⛔ Khusus owner/admin bot.");
  ctx.reply("👑 PANEL OWNER\n/stats\n/broadcast pesan\n/addadmin ID\n/deladmin ID\n/banuser ID\n/unbanuser ID");
});
bot.command("stats", (ctx) => {
  if (!isAdmin(ctx)) return ctx.reply("⛔ Khusus owner/admin bot.");
  const users = readJson(USERS_FILE, {});
  const admins = readJson(ADMINS_FILE, []);
  const banned = readJson(BANNED_FILE, []);
  ctx.reply(`📊 STATISTIK BOT\n👥 Total pengguna: ${Object.keys(users).length}\n🛡️ Total admin: ${admins.length}\n⛔ Total diblokir: ${banned.length}`);
});
bot.command("addadmin", (ctx) => {
  if (!isOwner(ctx)) return ctx.reply("⛔ Hanya owner.");
  const id = Number(ctx.message.text.split(/\s+/)[1]);
  if (!id) return ctx.reply("Contoh: /addadmin 123456789");
  const admins = readJson(ADMINS_FILE, []);
  if (id === OWNER_ID || admins.includes(id)) return ctx.reply("Pengguna sudah menjadi Owner atau Admin.");
  admins.push(id); writeJson(ADMINS_FILE, admins);
  ctx.reply(`✅ Admin berhasil ditambahkan: ${id}`);
});
bot.command("deladmin", (ctx) => {
  if (!isOwner(ctx)) return ctx.reply("⛔ Hanya owner.");
  const id = Number(ctx.message.text.split(/\s+/)[1]);
  if (!id) return ctx.reply("Contoh: /deladmin 123456789");
  writeJson(ADMINS_FILE, readJson(ADMINS_FILE, []).filter(x => x !== id));
  ctx.reply(`✅ Admin ${id} dihapus jika sebelumnya terdaftar.`);
});
bot.command("banuser", (ctx) => {
  if (!isOwner(ctx)) return ctx.reply("⛔ Hanya owner.");
  const id = Number(ctx.message.text.split(/\s+/)[1]);
  if (!id) return ctx.reply("Contoh: /banuser 123456789");
  const banned = readJson(BANNED_FILE, []);
  if (!banned.includes(id)) banned.push(id);
  writeJson(BANNED_FILE, banned); ctx.reply(`⛔ Pengguna ${id} diblokir dari bot.`);
});
bot.command("unbanuser", (ctx) => {
  if (!isOwner(ctx)) return ctx.reply("⛔ Hanya owner.");
  const id = Number(ctx.message.text.split(/\s+/)[1]);
  if (!id) return ctx.reply("Contoh: /unbanuser 123456789");
  writeJson(BANNED_FILE, readJson(BANNED_FILE, []).filter(x => x !== id));
  ctx.reply(`✅ Blokir pengguna ${id} dibuka.`);
});
bot.command("broadcast", async (ctx) => {
  if (!isOwner(ctx)) return ctx.reply("⛔ Hanya owner.");
  const message = ctx.message.text.replace(/^\/broadcast(@\w+)?\s*/i, "").trim();
  if (!message) return ctx.reply("Contoh: /broadcast Halo semua!");
  const users = Object.keys(readJson(USERS_FILE, {}));
  let success = 0, failed = 0;
  await ctx.reply(`📢 Memulai broadcast ke ${users.length} pengguna...`);
  for (const id of users) {
    try { await ctx.telegram.sendMessage(id, `📢 PESAN OWNER\n\n${message}`); success++; }
    catch { failed++; }
    await new Promise(r => setTimeout(r, 40));
  }
  ctx.reply(`✅ Broadcast selesai.\nBerhasil: ${success}\nGagal: ${failed}`);
});
// === DOWNLOADER - YT & TIKTOK ===
bot.command('menu', (ctx) => {
  const nama = ctx.from.first_name;
  const status = ctx.from.id === OWNER_ID ? 'Owner 👑' : 'User';
  ctx.reply(`✦ INFO KAMU\n◇ Nama : ${nama}\n◇ Status : ${status}\n◇ Limit : Unlimited ♾️\n\n✦ DOWNLOADER\n◇ /ytmp3 [link] - YT jadi Lagu\n◇ /ytmp4 [link] - YT jadi Video\n◇ /tiktok [link] - TikTok no watermark`);
});

bot.command('ytmp3', async (ctx) => {
  const url = ctx.message.text.split(' ')[1];
  if (!url) return ctx.reply('Kirim gini: /ytmp3 https://youtu.be/xxxx');
  await ctx.reply('⏳ Lagi download MP3, tunggu bentar...');
  try {
    await execFileAsync('yt-dlp', ['-x', '--audio-format', 'mp3', '-o', 'lagu.%(ext)s', url]);
    await ctx.replyWithAudio({ source: 'lagu.mp3' });
    fs.unlinkSync('lagu.mp3');
  } catch (e) { ctx.reply('Gagal download: ' + e.message); }
});

bot.command('ytmp4', async (ctx) => {
  const url = ctx.message.text.split(' ')[1];
  if (!url) return ctx.reply('Kirim gini: /ytmp4 https://youtu.be/xxxx');
  await ctx.reply('⏳ Lagi download MP4, tunggu bentar...');
  try {
    await execFileAsync('yt-dlp', ['-f', 'mp4', '-o', 'video.%(ext)s', url]);
    await ctx.replyWithVideo({ source: 'video.mp4' });
    fs.unlinkSync('video.mp4');
  } catch (e) { ctx.reply('Gagal download: ' + e.message); }
});

bot.command('tiktok', async (ctx) => {
  const url = ctx.message.text.split(' ')[1];
  if (!url) return ctx.reply('Kirim gini: /tiktok [link tiktok]');
  await ctx.reply('⏳ Lagi download TikTok, tunggu bentar...');
  try {
    await execFileAsync('yt-dlp', ['-o', 'tiktok.%(ext)s', url]);
    await ctx.replyWithVideo({ source: 'tiktok.mp4', caption: 'Nih TikTok-nya, tanpa watermark!' });
    fs.unlinkSync('tiktok.mp4');
  } catch (e) { ctx.reply('Gagal download: ' + e.message); }
});
            
bot.catch((err, ctx) => {
  console.error("Bot error:", err);
  if (ctx && ctx.chat) ctx.reply("⚠️ Terjadi kesalahan saat memproses perintah.").catch(() => {});
});

bot.launch()
  .then(() => console.log("✅ TELEGRAM MULTIBOT PRO AKTIF!"))
  .catch((err) => {
    console.error("❌ Gagal menjalankan bot:", err);
    process.exit(1);
  });

process.once("SIGINT", () => bot.stop("SIGINT"));
process.once("SIGTERM", () => bot.stop("SIGTERM"));
