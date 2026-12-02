import ToolBlock from "~/components/ToolBlock";

export default function Home() {
  return (
    <div class="flex flex-col m-4 border">
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 border-b">
        <div class="flex flex-col">
          <span class="tool-header">// ENTROPY_REPORT</span>
          <span class="py-4 text-xs leading-relaxed">
            Asset manipulation in modern game development is a complex and repetitive process that
            drains time and focus from creative problem solving.
          </span>
        </div>
        <div class="flex flex-col w-full">
          <span class="tool-header">// OPERATIONAL_GOAL</span>
          <div class="flex flex-col gap-2 py-4 text-xs leading-relaxed">
            <span>&bullet; REDUCE_FRICTION</span>
            <span>&bullet; ACCELERATE_ITERATION</span>
            <span>&bullet; ELIMINATE_REPETITION</span>
          </div>
        </div>
        <div class="flex flex-col w-full">
          <span class="tool-header">// THESIS</span>
          <span class="py-4 text-xs leading-relaxed">
            When working with assets in video games you do a lot of repetitive things. This is a
            subset of tools that help with those repetitive tasks, freeing up time to focus on the
            creative and technical challenges that actually matter.
          </span>
        </div>
        <div class="flex flex-col w-full">
          <span class="tool-header">// IMPLEMENTATION</span>
          <span class="py-4 text-xs leading-relaxed">
            This site provides tools to help with image, audio, and map generation. Each is a
            workflow that runs entirely client-side in your browser. No data is sent or stored
            anywhere. These are simple utilities and algorithms meant to save time on small tasks.
          </span>
        </div>
      </div>
      <ToolBlock />
    </div>
  );
}
