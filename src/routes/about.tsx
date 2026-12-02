export default function About() {
  return (
    <div class="flex flex-col p-4 border m-4 h-full">
      <div class="flex flex-col">
        <span class="tool-header">// OVERVIEW</span>
        <span class="py-4 text-xs leading-relaxed">
          Game Dev Grab Bag Tools is a focused suite of utilities for common asset
          workflows in game development. The tools run client-side to keep iteration
          fast and private.
        </span>
      </div>

      <div class="flex flex-col w-full">
        <span class="tool-header">// PHILOSOPHY</span>
        <div class="flex flex-col gap-2 py-4 text-xs leading-relaxed">
          <span>&bullet; Focused, single-purpose tools</span>
          <span>&bullet; Client-side processing only (no uploads)</span>
          <span>&bullet; Fast, script-friendly outputs for pipelines</span>
        </div>
      </div>

      <div class="flex flex-col w-full">
        <span class="tool-header">// CREDITS</span>
        <span class="py-4 text-xs leading-relaxed">
          Game Dev Grab Bag Tools. Built with SolidJS, Three.js, Electron, and Tailwind CSS.
        </span>
      </div>
    </div>
  );
}
