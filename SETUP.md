# Apne channel ke liye setup (naya maalik)

Ye project roz apne aap videos banata hai, aur YouTube, Facebook aur Instagram par apne time par daalta hai.
Har video news par hoti hai ya aapke niche ke content par. Saath mein ek dashboard milta hai, aur roz raat 9 baje report mail aata hai.
Ye guide ek naye maalik (naya GitHub account, naye channel, nayi keys) ke liye hai. Kisi aur ki koi key isme nahi hai,
aur fork mein kisi ki keys nahi aati.

Kul samay: ek baar ~1–2 ghante. Iske baad sab kuch apne aap chalta hai, PC band rahe tab bhi.

> **Claude Code ke saath karna ho to:** naye maalik ke laptop par Claude Code unki ID se kholo, is repo ki copy mein
> jao, aur kaho: *"SETUP.md padh kar step by step mera setup karo; jahan login, password ya key chahiye wahan mujhse
> karwao."* Claude har step par browser kholega. Login, password aur keys aap khud bharoge.

---

## Kya-kya chahiye (sab free)

| Cheez | Kis liye |
|---|---|
| GitHub account | Code aur roz ke videos chalane ki machine (GitHub Actions) |
| Google account + YouTube channel | YouTube upload |
| Facebook Page + Instagram Professional (Business/Creator) account, Page se juda hua | Facebook aur Instagram upload |
| Gmail (2-Step Verification on) | Error mail aur raat ki report |
| Groq aur/ya Gemini key | Script aur awaaz |
| Cloudflare account | Pictures |
| Render account | Dashboard |
| cron-job.org account | Har 15 minute GitHub ko jagana (GitHub ka apna schedule late ho jaata hai) |
| (Optional) Hugging Face Space | Tez render; na ho to GitHub ki machine khud render karti hai |

PC par: **Python 3.10+**, **Node.js 20**, **Git**, aur **GitHub CLI (`gh`)**.

---

## 1. Code apne GitHub par lo

1. Original repo kholo aur **Fork** dabao. "Copy the `main` branch only" ticked rehne do.
2. Apni fork mein: **Actions** tab → *"I understand my workflows, go ahead and enable them"*.
3. **Settings → Pages** → Source: *Deploy from a branch* → Branch `main`, folder `/docs` → Save.
   Thodi der mein `https://<aapka-github-naam>.github.io/<repo-naam>/` khulega. Ye app ka home aur privacy page hai, jo Google maangta hai.
4. Apne PC par:
   ```powershell
   git clone https://github.com/<aapka-github-naam>/<repo-naam>.git
   ```
   ```powershell
   cd <repo-naam>
   ```
   ```powershell
   pip install -r requirements.txt
   ```
   ```powershell
   npm ci
   ```

## 2. App kholo (sirf keys aur logins lene ke liye)

```powershell
python run.py
```
Browser mein app khulegi (`http://127.0.0.1:5050`). **Settings** mein:
- Video language, channel niche/style, awaaz, video length, frame (9:16)
- **Auto news videos: Off** rakho (videos GitHub banayega, PC nahi)

## 3. Keys (Settings → API keys)

| Key | Kahan se | Kya bharna hai |
|---|---|---|
| **Groq** | console.groq.com → API Keys | `GROQ_API_KEY` |
| **Gemini** | aistudio.google.com → Get API key | `GEMINI_API_KEY` (awaaz ke liye bhi) |
| **Cloudflare** | dash.cloudflare.com → AI → Workers AI → *Use REST API*: Account ID + "Workers AI" token | `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` |
| **Gmail** | myaccount.google.com → Security → 2-Step Verification on → **App passwords** → naya banao | `SMTP_EMAIL` (apna Gmail) aur 16 akshar ka app password. Phir **Test** dabao, mail aana chahiye. |
| **Hugging Face** (optional) | Ek chalta render Space ho to uska address `https://<naam>.hf.space`; private Space ho to HF token | `CLOUD_HF_URL`, `CLOUD_HF_TOKEN` |

Har key ke saath **Test** dabao, "Connected" aana chahiye.

### YouTube
1. console.cloud.google.com → naya project → **APIs & Services → Library → YouTube Data API v3 → Enable**.
2. **Google Auth Platform → Branding**:
   - App name: kuch bhi
   - Support email aur developer email: apna Gmail
   - **Logo mat lagao.** Logo lagane se Google lambi jaanch maangta hai.
   - Home page: `https://<naam>.github.io/<repo>/`
   - Privacy: `https://<naam>.github.io/<repo>/privacy.html`
   - Authorised domain: `<naam>.github.io`
   - Save
3. **Clients → Create client → Web application** → Authorised redirect URI: `http://127.0.0.1:5050/oauth/callback`.
   Client ID aur Client Secret ko app ki YouTube key mein daalo.
4. **Audience → Publish app → Confirm** ("In production"). Testing mein login 7 din mein khatam ho jaata hai.
5. App mein **Connect YouTube** dabao → apna channel chuno → *Advanced → Go to (app)* → Continue.

### Facebook aur Instagram
1. Instagram account ko **Professional** banao aur apne **Facebook Page** se jodo (Instagram app → Settings → Account type; Page → Linked accounts).
2. developers.facebook.com → **Create app** (Business) → *Instagram API* aur *Facebook Login for Business* jodo.
3. **Graph API Explorer** mein apni app chuno, aur ye permissions do:
   `pages_show_list, pages_read_engagement, pages_manage_posts, publish_video, instagram_basic, instagram_content_publish, business_management`
   → *Generate token* → apna Page chuno.
4. Token ko *Access Token Debugger* mein **Extend** karo (lamba token). Phir Explorer mein `me/accounts` chalao: wahan Page ID aur **Page token** milega.
5. Explorer mein `<page-id>?fields=instagram_business_account` chalao. Isse Instagram account ID milega.
6. App mein bharo:
   - Facebook: `FACEBOOK_PAGE_ID`, `FACEBOOK_PAGE_TOKEN`
   - Instagram: `INSTAGRAM_ACCOUNT_ID`, aur `INSTAGRAM_ACCESS_TOKEN` (wahi Page token)
7. Dono par **Test** dabao.

> Facebook/Instagram tokens kuch mahine mein expire ho sakte hain. Tab error mail aayega; naya token bana kar step 4 chalao.

## 4. Keys GitHub par bhejo

```powershell
gh auth login
```
(apne GitHub account se)
```powershell
python tools/github_secrets.py <aapka-email@gmail.com>
```
Ye teen encrypted secrets banata hai: `FACTORY_SETTINGS_B64`, `YOUTUBE_TOKEN_B64`, `NOTIFY_EMAIL`. Koi key badlo ya
dobara connect karo, to ye command phir chalao.

## 5. Pehla test

GitHub → apni repo → **Actions → Auto news videos → Run workflow** → mode **test** → Run.
~20 minute mein video banegi, upload nahi hogi. Run ke neeche **test-video** se download karke dekh lo.

## 6. Dashboard (Render, free)

1. GitHub par ek **fine-grained token** banao: Settings → Developer settings → Fine-grained tokens → Generate.
   - Repository: sirf apni repo
   - Permissions: **Actions**, **Variables** aur **Contents** teeno *Read and write*
   - Expiration: No expiration
2. render.com → **New → Blueprint** → apni repo chuno. Render ye poochega:
   - `GITHUB_REPO` = `<aapka-github-naam>/<repo-naam>`
   - `GITHUB_TOKEN` = upar wala token
   → **Deploy**.
3. Password: Render → service → **Environment** → `DASHBOARD_PASSWORD` (aankh wala button). Chaho to apna rakh lo.
4. Repo → Settings → Secrets and variables → Actions → **Variables** → `DASHBOARD_URL` = Render ka address
   (`https://....onrender.com`). Raat ki report mein dashboard ka link isi se aata hai.

## 7. cron-job.org (videos theek time par)

cron-job.org par free account banao (signup apne normal browser se karo). Phir ek aur GitHub token banao: sirf apni
repo, sirf **Actions: Read and write**. Uske baad **do jobs** banao:

| | Job 1: News video check | Job 2: Daily report |
|---|---|---|
| URL | `https://api.github.com/repos/<naam>/<repo>/actions/workflows/auto-news.yml/dispatches` | wahi |
| Schedule | Every **15 minutes** | Every day **15:30** (UTC = 21:00 IST) |
| Advanced → Method | POST | POST |
| Headers | `Accept: application/vnd.github+json`, `Content-Type: application/json`, `Authorization: Bearer <token>` | wahi |
| Body | `{"ref":"main","inputs":{"slot":"next","mode":"upload"}}` | `{"ref":"main","inputs":{"slot":"00:00","mode":"report"}}` |

Sahi chalne par har run GitHub Actions mein dikhega (zyadatar 1 minute se kam ke "kuch karna nahi" wale checks).

## 8. Apne hisaab se settings (dashboard → Settings)

- **Upload times:** kitni videos roz aur kab (IST). YouTube ~6 upload/din tak hi maanta hai.
- **Which videos:** Random news / News from my categories / **Content from my niche** (jaise mythology, facts, science, AI)
- **Make each video early:** default 2 ghante pehle
- **Keep old data:** default 3 din

**Save** dabao; agle 15 minute ke check se lagu ho jaata hai.

## Roz kya hota hai

- Har time se ~2 ghante pehle video banti hai (~25 min). Bante hi YouTube aur Facebook par upload hoti hai, aur apne time
  par public hoti hai. Instagram par theek time par post hoti hai.
- Sensitive topics (dharm, jaati, dange, aatankwad, wagairah) par video nahi banti.
- Koi run toot jaaye to checker backup se upload karta hai, ya video dobara banata hai.
- Dashboard → **Create:** apne topic par khud video, kisi scheduled time ki jagah ya extra.
  **Waiting:** bani hui videos dekhna, upload, reschedule ya delete. **Overview:** kisi time ko skip karna.
- Mail: har error par turant, aur roz 21:00 IST ki report.

## Original project ke naye sudhaar lena

Apni fork par GitHub mein **Sync fork → Update branch** dabao. Aapki keys aur settings waisi hi rehti hain.
