import { Hono } from "hono";
import generateController from "./modules/generate/controller.ts";
import rewriteController from "./modules/rewrite/controller.ts";
import metaController from "./modules/meta/controller.ts";
import logsController from "./modules/logs/controller.ts";
import licenseController from "./modules/license/controller.ts";
import billingController from "./modules/billing/controller.ts";
import { createLicenseMiddleware } from "./modules/license/middleware.ts";
import type { AppRouteVars } from "./types/app.ts";

const router = new Hono<{ Variables: AppRouteVars }>();

// ── Public — không cần auth ───────────────────────────────────────────────
router.route("/license", licenseController);
router.route("/billing", billingController);

// ── Protected — sub-router riêng với middleware gắn trực tiếp ────────────
const protected_ = new Hono<{ Variables: AppRouteVars }>();
protected_.use("/*", createLicenseMiddleware());
protected_.route("/generate", generateController);
protected_.route("/rewrite", rewriteController);
protected_.route("/meta", metaController);
protected_.route("/logs", logsController);

router.route("/", protected_);

export default router;
