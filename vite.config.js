import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { loadEnv } from 'vite';

// Load env vars for use in config (Vite doesn't load .env files until after config is processed)
const env = loadEnv('development', process.cwd(), '');

/**
 * Fails the build if any route is not prerendered. adapter-static's own
 * `strict` check is skipped once `fallback` is set, and without this a dynamic
 * route would build cleanly, then be served as 404.html with a 404 status.
 *
 * @param {import('@sveltejs/kit').Adapter} wrapped
 * @returns {import('@sveltejs/kit').Adapter}
 */
function requireFullPrerender(wrapped) {
  return {
    ...wrapped,
    async adapt(builder) {
      const dynamic = builder.routes.filter(
        (route) => route.prerender !== true
      );
      if (dynamic.length > 0) {
        const ids = dynamic.map((route) => route.id).join(', ');
        throw new Error(
          `Every route must be prerendered, but these are not: ${ids}`
        );
      }
      return wrapped.adapt(builder);
    },
  };
}

/**
 * SvelteKit's configuration, which lived in svelte.config.js before
 * SvelteKit 3. Exported for src/test/kit-config.test.ts.
 *
 * @type {import('@sveltejs/kit/vite').Config}
 */
export const kitConfig = {
  preprocess: vitePreprocess({
    script: true,
  }),

  adapter: requireFullPrerender(
    adapter({
      pages: 'build',
      assets: 'build',
      // Keep this: without a top-level 404.html, Cloudflare Pages runs the
      // site as a single-page app and answers every unknown path, missing
      // /_app/ scripts included, with index.html and a 200, which breaks
      // script loads after a deploy. SvelteKit writes this fallback with
      // absolute asset paths, so it loads at any URL depth; the client
      // router then renders src/routes/+error.svelte.
      fallback: '404.html',
      precompress: false,
    })
  ),
  prerender: {
    // Keep this at 'fail', SvelteKit's default. With 'warn', a page that
    // throws while it is prerendered is left out of the build and the
    // build still succeeds, so the site deploys without that page. A link
    // to a page that does not exist is treated the same way, so 'fail'
    // also stops the build on a broken internal link.
    handleHttpError: 'fail',
    handleMissingId: ({ id, path }) => {
      // Ignore hash fragments that are URL parameters (contain =)
      if (id.includes('=')) {
        return;
      }
      // Otherwise, throw the error
      throw new Error(`Missing ID: ${id} on page ${path}`);
    },
  },
};

/** @type {import('vite').Plugin} */
const viteHeaderPlugin = {
  name: 'add headers',
  configureServer: (server) => {
    server.middlewares.use((_req, res, next) => {
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET');
      res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
      res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp');
      next();
    });
  },
};

/**
 * Answers /api/treasury-rate in development with the function Cloudflare Pages
 * runs on the site.
 *
 * @type {import('vite').Plugin}
 */
const treasuryRatePlugin = {
  name: 'treasury rate function',
  configureServer: (server) => {
    server.middlewares.use('/api/treasury-rate', async (_req, res, next) => {
      try {
        const { onRequestGet } = await server.ssrLoadModule(
          '/functions/api/treasury-rate.ts'
        );
        const response = await onRequestGet();
        res.statusCode = response.status;
        res.setHeader('Content-Type', 'application/json');
        res.end(await response.text());
      } catch (error) {
        next(error);
      }
    });
  },
};

/** @type {import('vitest/config').ViteUserConfig} */
const config = {
  plugins: [viteHeaderPlugin, treasuryRatePlugin, sveltekit(kitConfig)],
  server: {
    // Allow additional hosts via VITE_ALLOWED_HOST env var (e.g., for ngrok testing)
    allowedHosts: env.VITE_ALLOWED_HOST ? [env.VITE_ALLOWED_HOST] : [],
  },
  optimizeDeps: {
    // Exclude libs that appear to generate unstable pre-bundled chunk names or
    // are ESM-only / ship conditionally. This prevents Vite from trying to
    // cache them under hashed chunk filenames that later go missing.
    exclude: ['posthog-js'],
  },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          include: ['src/**/*.{test,spec}.{js,ts}'],
          // Disable the fuzz test except for manual runs:
          // To run the fuzz test manually, use:
          //   npm test src/test/strategy/fuzz.test.ts
          exclude: [
            'src/**/*.svelte.test.ts',
            'src/test/strategy/fuzz.test.ts',
            'src/test/strategy/grid-benchmark.test.ts',
          ],
        },
      },
      {
        // Mounts Svelte components in a simulated browser, for behavior
        // that lives in a component's reactivity rather than in a module.
        // The browser condition loads Svelte's client runtime, which `mount`
        // needs; the unit project keeps the default resolution.
        extends: true,
        resolve: { conditions: ['browser'] },
        test: {
          name: 'component',
          include: ['src/**/*.svelte.test.ts'],
          environment: 'happy-dom',
        },
      },
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov'],
      include: ['src/lib/**/*.ts'],
      exclude: [
        'node_modules/**',
        'src/stories/**',
        '**/*.stories.ts',
        '**/*.test.ts',
        '.storybook/**',
        'src/routes/**',
        'src/lib/strategy/**',
      ],
      thresholds: {
        lines: 70,
        functions: 70,
        branches: 60,
        statements: 70,
      },
    },
  },
  build: {
    sourcemap: true,
    target: 'es2022',
    // Browsers older than these do not know `light-dark()`, which src/colors.css
    // is built on, so it is translated to custom properties for them.
    cssTarget: ['chrome107', 'edge107', 'firefox104', 'safari15'],
  },
};

export default config;
