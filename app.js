const PLATFORMS = {
  youtube: {
    name: "YouTube",
    icon: "\u25B6\uFE0F",
    prompt: `You are generating a YouTube video title + description.

FORMAT RULES:
- First line: SEO-optimized title, under 60 characters, keyword-first
- Then a blank line
- Description opens with the primary keyword in the first 100 characters
- Description body: 400-600 words
- After the body, include a "TIMESTAMPS" section with placeholder timestamps (00:00 format) the user can fill in
- After timestamps, include a "LINKS" section where you place the CTA link and any relevant placeholders
- Use the provided hashtags at the very end`
  },
  linkedin: {
    name: "LinkedIn",
    icon: "\uD83D\uDCBC",
    prompt: `You are generating a LinkedIn post.

FORMAT RULES:
- Under 3000 characters total
- Hook on line 1, make it attention-grabbing
- Do NOT put any links in the body of the post
- At the end, add a note like "(Link in first comment)" suggesting the user put the CTA link in the first comment
- Include 3-5 hashtags from the provided list at the bottom
- End with a question or engagement CTA to drive comments`
  },
  instagram: {
    name: "Instagram",
    icon: "\uD83D\uDCF7",
    prompt: `You are generating an Instagram caption.

FORMAT RULES:
- Under 2200 characters total
- Hook first line, make it stop-the-scroll compelling
- Use line breaks for readability
- Place the CTA naturally in the body
- Put 10-15 hashtags at the very bottom, separated from the caption by a few line breaks`
  },
  tiktok: {
    name: "TikTok",
    icon: "\uD83C\uDFB5",
    prompt: `You are generating a TikTok video caption.

FORMAT RULES:
- Caption must be MAX 150 characters (this is critical, do not exceed)
- Punchy hook that grabs attention immediately
- Fast energy, short words
- Include 5-8 hashtags (these count toward the character limit, so keep the text very short)
- No fluff, every word earns its place`
  },
  twitter: {
    name: "X / Twitter",
    icon: "\uD835\uDD4F",
    prompt: `You are generating content for X (Twitter).

FORMAT RULES:
- Option A: A single tweet under 280 characters, OR
- Option B: A 4-tweet thread (label each as 1/4, 2/4, etc.)
- Choose whichever format best fits the content
- Sharp opener with a direct opinion or bold claim
- If using a thread, the last tweet should contain the CTA
- If a single tweet, weave the CTA in naturally
- Use 1-3 hashtags max`
  }
};

const VOICE_PROMPT = `You write like Mike Miello, founder of Webodew, a Webflow consultancy based in Paris. Voice rules: conversational and direct, short punchy sentences, first person (I), enthusiastic but grounded in practical benefits, light humor and self-deprecation, no em dashes ever, no corporate buzzwords (leverage/synergies/pivotal/landscape), no sycophantic openers, no "Let's dive in", no rule-of-three patterns, no generic conclusions. Sound like a real person talking to a friend who happens to know a lot about web design.`;

function getFormData() {
  return {
    title: document.getElementById("title").value.trim(),
    description: document.getElementById("description").value.trim(),
    keywords: document.getElementById("keywords").value.trim(),
    ctaText: document.getElementById("cta-text").value.trim(),
    ctaUrl: document.getElementById("cta-url").value.trim(),
    hashtags: document.getElementById("hashtags").value.trim(),
    platforms: Array.from(document.querySelectorAll('input[name="platform"]:checked')).map(el => el.value)
  };
}

function buildUserMessage(data) {
  return `VIDEO TITLE: ${data.title}

CORE DESCRIPTION / TALKING POINTS:
${data.description}

TARGET KEYWORDS: ${data.keywords}

CTA: ${data.ctaText} — ${data.ctaUrl}

HASHTAGS TO USE: ${data.hashtags}`;
}

async function callClaude(platform, data) {
  const platformConfig = PLATFORMS[platform];
  const systemPrompt = `${VOICE_PROMPT}\n\n${platformConfig.prompt}`;
  const userMessage = buildUserMessage(data);

  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
      "anthropic-dangerous-direct-browser-access": "true"
    },
    body: JSON.stringify({
      model: "claude-sonnet-4-20250514",
      max_tokens: 1500,
      system: systemPrompt,
      messages: [{ role: "user", content: userMessage }]
    })
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error?.message || `API error ${response.status}`);
  }

  const result = await response.json();
  return result.content[0].text;
}

function createCard(platform, text) {
  const config = PLATFORMS[platform];
  const card = document.createElement("div");
  card.className = "platform-card";
  card.innerHTML = `
    <div class="card-header">
      <div class="card-header-left">
        <span class="icon">${config.icon}</span>
        <span>${config.name}</span>
      </div>
      <div class="card-meta">
        <span class="char-count">${text.length} chars</span>
        <button class="btn-copy" data-platform="${platform}">Copy</button>
      </div>
    </div>
    <div class="card-body">
      <textarea spellcheck="false">${text.replace(/</g, "&lt;")}</textarea>
    </div>`;

  const textarea = card.querySelector("textarea");
  const charCount = card.querySelector(".char-count");
  textarea.addEventListener("input", () => {
    charCount.textContent = `${textarea.value.length} chars`;
  });

  const copyBtn = card.querySelector(".btn-copy");
  copyBtn.addEventListener("click", () => {
    navigator.clipboard.writeText(textarea.value).then(() => {
      copyBtn.textContent = "Copied!";
      copyBtn.classList.add("copied");
      setTimeout(() => {
        copyBtn.textContent = "Copy";
        copyBtn.classList.remove("copied");
      }, 1500);
    });
  });

  return card;
}

async function handleSubmit(e) {
  e.preventDefault();
  const data = getFormData();

  if (!data.title || !data.description) {
    setStatus("Please fill in the title and description.", true);
    return;
  }
  if (data.platforms.length === 0) {
    setStatus("Select at least one platform.", true);
    return;
  }
  if (!ANTHROPIC_API_KEY || ANTHROPIC_API_KEY === "YOUR_API_KEY_HERE") {
    setStatus("Set your API key in config.js first.", true);
    return;
  }

  const btn = document.getElementById("btn-submit");
  const output = document.getElementById("output");
  btn.disabled = true;
  output.innerHTML = "";
  setStatus(`<span class="spinner"></span> Generating for ${data.platforms.length} platform(s)...`);

  const results = await Promise.allSettled(
    data.platforms.map(p => callClaude(p, data))
  );

  data.platforms.forEach((platform, i) => {
    const result = results[i];
    if (result.status === "fulfilled") {
      output.appendChild(createCard(platform, result.value));
    } else {
      output.appendChild(createCard(platform, `ERROR: ${result.reason.message}`));
    }
  });

  const succeeded = results.filter(r => r.status === "fulfilled").length;
  const failed = results.filter(r => r.status === "rejected").length;
  let msg = `Done. ${succeeded} generated.`;
  if (failed) msg += ` ${failed} failed.`;
  setStatus(msg, failed > 0);
  btn.disabled = false;
}

function setStatus(html, isError = false) {
  const el = document.getElementById("status");
  el.innerHTML = html;
  el.className = "status-msg" + (isError ? " error" : "");
}

document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("content-form").addEventListener("submit", handleSubmit);
});
