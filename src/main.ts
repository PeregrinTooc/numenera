// Entry point for the application.
// Creates the app and hands over to the modules in src/app/.

import "./styles/main.css";
import { bootstrap } from "@/app/bootstrap";
import { createApp } from "@/app/createApp";
import { registerUpdatePrompt } from "@/app/updatePrompt";

const ctx = createApp();
registerUpdatePrompt();

document.addEventListener("DOMContentLoaded", () => bootstrap(ctx));
