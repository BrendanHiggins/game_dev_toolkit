import { A } from "@solidjs/router";
import ThemeToggle from "./ThemeToggle";

export default function Nav() {
  return (
    <nav class="flex flex-row border-b items-center justify-between h-12 max-h-12">
      <div class="flex flex-row h-full">
        <A href="/" class="navbar-link" activeClass="active" end>
          Home
        </A>
        <A href="/about" class="navbar-link" activeClass="active">
          About
        </A>
      </div>
      <div class="flex flex-row h-full">
        <ThemeToggle></ThemeToggle>
      </div>
    </nav>
  );
}
