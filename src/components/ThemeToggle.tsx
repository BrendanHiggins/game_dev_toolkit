import { CgBulb, CgDarkMode } from "solid-icons/cg";
import { useTheme } from "./ThemeContext";

export default function ThemeToggle() {
  const { isDark, toggleTheme } = useTheme();

  return (
    <div
      class="flex h-full min-h-12 border-b items-center justify-center cursor-pointer px-4 hover:invert"
      onClick={toggleTheme}
    >
      <CgDarkMode />
    </div>
  );
}
