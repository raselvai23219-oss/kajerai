# Pixel Perfect Photos

Build a high-performance "AI Photo Editing REST API Gateway" microservice designed to serve external React/web clients for passport and studio photo editing.



### 1. Core REST Endpoints (Public APIs under /api/public/v1/*):

- POST /api/public/v1/passport-photo: Accepts image (Base64 or multipart), size (passport, stamp, visa, dual, or custom mm width/height), background_color, clothing_option (men suit, jacket, t-shirt, panjabi; women sari, hijab, kameez), and quality (low, medium, high). Returns processed high-res 300 DPI image URL/Base64.

- POST /api/public/v1/dual-photo: Accepts two photos, combines them into a 90x55mm dual/couple passport photo canvas with edge bleed protection.

- POST /api/public/v1/remove-bg: High-precision background removal returning transparent PNG.

- POST /api/public/v1/enhance-face: Upscales and enhances facial details, skin texture, and sharpness.



### 2. Security & Rate Limiting:

- Header-based API Key authentication (x-api-key).

- Domain whitelist / CORS restriction setting so requests are only accepted from my specified frontend website domains.

- API Key usage logs with processing duration, endpoint hit, and status codes.



### 3. Developer Portal & Interactive Docs (Home Page):

- Clean, dark-themed modern documentation page (Scalar/Stripe style).

- "Try it Out" interactive API tester directly in the browser (upload photo, select options, and inspect JSON response + resulting image).

- Copy-paste ready integration code snippets specifically for:

  1. React.js (custom usePhotoEditor hook + fetch example)

  2. Next.js / Node.js

  3. cURL

- Clear status response format:

  {

    "status": "success",

    "image_url": "...",

    "dimensions": { "width": 600, "height": 600 },

    "execution_time_ms": 1240

  }



### 4. Admin Management:

- A protected dashboard to generate, revoke, and manage API keys.

- Set monthly/daily request limits per API key.

- Liv

e traffic and error log viewer.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://kajerai.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/2ac4f1a4-d0ca-43f0-8479-119cee2fb6f9).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
