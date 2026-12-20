<div align="center">

<img src="https://raw.githubusercontent.com/kapsaloco/HumanCAPTCHA/main/src/assets/human-captcha-icon.svg" alt="HumanCAPTCHA logo" width="72" height="72">

# HumanCAPTCHA

*Prove that you are human. Whatever that means.*

[![Live demo](https://img.shields.io/badge/demo-live-2563eb.svg)](https://kapsaloco.github.io/HumanCAPTCHA/)
[![Version 1.1.1](https://img.shields.io/badge/version-1.1.1-059669.svg)](https://github.com/kapsaloco/HumanCAPTCHA/releases)
[![Demo deployment status](https://github.com/kapsaloco/HumanCAPTCHA/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/kapsaloco/HumanCAPTCHA/actions/workflows/deploy-pages.yml)
[![MIT license](https://img.shields.io/badge/license-MIT-475569.svg)](https://github.com/kapsaloco/HumanCAPTCHA/blob/main/LICENSE)

**[Releases & Contributing](#releases--contributing)** · **[API Reference](#configuration)**

</div>

HumanCAPTCHA is a zero-dependency CAPTCHA widget that asks absurd multiple-choice questions instead of making visitors identify traffic lights. It runs in the browser by default and supports server-side verification for protected actions.

<div align="center">

![HumanCAPTCHA widget with an unchecked I am human box](./src/assets/humancaptchascreen.png)

</div>

## Features

- **Absurd challenges.** Play from Easy through Hard, try the unwinnable Impossible mode, or add your own questions.
- **Two verification modes.** Run it in the browser or verify single-use tokens on your server.
- **Form integration.** Block submission until the visitor passes and include the token as a form field.
- **Customizable appearance.** Choose a modal or inline widget, light or dark themes, and seven accent colors. Shadow DOM keeps styles isolated.
- **Keyboard support.** Navigate answers with the keyboard and close the modal with Escape. The widget respects reduced-motion preferences.

## Install

```sh
npm install human-captcha
```

## Use in a form

```html
<form action="/signup" method="post">
  <label>Email <input name="email" type="email" required></label>
  <div id="captcha"></div>
  <button type="submit">Sign up</button>
</form>
```

```ts
import { HumanCaptcha } from "human-captcha";

new HumanCaptcha({
  container: "#captcha",
  theme: "auto",
  fairMode: true,
  showResultScreen: false,
  blockFormSubmit: true,
});
```

The widget blocks form submission in the browser until the visitor passes and adds an `hc-response` field. For a standalone widget, mount it outside the form and use `onComplete(result)` or call `await captcha.verify()` on your instance.

### Plain HTML

Load the CDN bundle to mount the widget automatically. Put this element inside a form and add `data-block-form-submit="true"` for the same browser-side form behavior.

```html
<div data-human-captcha data-theme="auto" data-fair-mode="true"></div>
<script src="https://unpkg.com/human-captcha@1/dist/human-captcha.global.js"></script>
```

### Server verification

For a protected endpoint, configure both URLs and validate the submitted token on your server. Use the same form markup and replace the widget setup with this configuration.

```ts
import { HumanCaptcha } from "human-captcha";

new HumanCaptcha({
  container: "#captcha",
  challengeUrl: "/api/captcha/challenge",
  verifyUrl: "/api/captcha/verify",
  action: "signup",
  showResultScreen: false,
  blockFormSubmit: true,
});
```

Wire these handlers into your server router. In the signup handler, return HTTP 403 if `captchaPassed(formData)` returns `false`.

```ts
import { createCaptchaVerifier } from "human-captcha/server";

const captcha = createCaptchaVerifier({
  secret: process.env.HUMAN_CAPTCHA_SECRET!,
  hostname: "example.com",
  action: "signup",
});

const headers = { "Cache-Control": "no-store" };

// GET /api/captcha/challenge
export async function challenge() {
  const result = await captcha.createChallenge({ difficulty: "medium" });
  return Response.json(result, { headers });
}

// POST /api/captcha/verify
export async function verify(request: Request) {
  const result = await captcha.verifyChallenge(await request.json());
  return Response.json(result, { headers });
}

// Call once per POST /signup, before creating the account.
export async function captchaPassed(formData: FormData) {
  const token = formData.get("hc-response");
  return typeof token === "string" && (await captcha.verifyToken(token)).valid;
}
```

Set `hostname` to your site's hostname and keep `HUMAN_CAPTCHA_SECRET` on the server. Generate it with `openssl rand -base64 32`. Reuse the verifier across requests. Supply a shared atomic `TokenStore` through `store` for multi-instance or serverless deployments. Rate-limit the CAPTCHA routes and cap the verification request body at your router or proxy.

## Configuration

| Option | What it controls |
| --- | --- |
| `container` | Required CSS selector or DOM element. |
| `difficulty`, `questionCount` | Choose `random`, `easy`, `medium`, `hard`, or `impossible` and set the number of questions. Impossible mode always fails. For server verification, set these on the server. |
| `customQuestions`, `questionIds` | Supply your own question bank or limit selection to specific IDs. |
| `theme`, `accentColor`, `mode` | Set a light, dark, or system theme, pick an accent preset, and choose a modal or inline widget. |
| `fairMode`, `showResultScreen` | Set `fairMode: true` to skip random joke failures and `showResultScreen: false` to skip the result card. |
| `blockFormSubmit`, `inputName` | Gate the parent form in the browser and customize the token field name. |
| `tokenTtlMs` | Local token lifetime in milliseconds. Defaults to two minutes. Server expiry still applies. |
| `onComplete`, `onFailure`, `onExpire` | Handle results and token expiration. |

See the exported [`HumanCaptchaOptions` type](https://github.com/kapsaloco/HumanCAPTCHA/blob/main/src/types.ts#L237) for the full list. Call `destroy()` when removing the widget in a single-page app.

## Releases & Contributing

- Browse [releases and downloads](https://github.com/kapsaloco/HumanCAPTCHA/releases).
- Found a bug or have a ridiculous question idea? [Open an issue](https://github.com/kapsaloco/HumanCAPTCHA/issues).

## License

[MIT](https://github.com/kapsaloco/HumanCAPTCHA/blob/main/LICENSE) © 2026 [George Kapsalakos](https://kapsalakos.com)
