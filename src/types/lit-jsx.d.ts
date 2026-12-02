import { JSX } from "solid-js";

// Import your class to get the exact property types
import { UiSelect } from "~/components/ui/UiSelect";
import { UiSlider } from "~/components/ui/UiSlider";
import { UiCheckbox } from "~/components/ui/UiCheckbox";
import { UiButton } from "~/components/ui/UiButton";
import { UiUploadImage } from "~/components/ui/UiUploadImage";
import { UiToolHeader } from "~/components/ui/UiToolHeader";
import { UiImageCanvas } from "~/components/ui/UiImageCanvas";
import { UiNumberInput } from "~/components/ui/UiNumberInput";
import { UiToggle } from "~/components/ui/UiToggle";
import { UiColorPicker } from "~/components/ui/UiColorPicker";

// Map Lit types to Solid JSX types
type LitToSolid<T> = Partial<T> &
  JSX.HTMLAttributes<T> & {
    // This allows the 'prop:' prefix and 'on:' prefix in Solid
    [K in keyof T as `prop:${K & string}`]?: T[K];
  } & {
    "on:update"?: (e: CustomEvent<any>) => void;
  };

declare module "solid-js" {
  namespace JSX {
    interface IntrinsicElements {
      // Register New Components Here
      "ui-tool-header": LitToSolid<UiToolHeader>;
      "ui-select": LitToSolid<UiSelect>;
      "ui-slider": LitToSolid<UiSlider>;
      "ui-image-canvas": LitToSolid<UiImageCanvas>;
      "ui-number-input": LitToSolid<UiNumberInput>;
      "ui-checkbox": LitToSolid<UiCheckbox>;
      "ui-toggle": LitToSolid<UiToggle> & { "on:update"?: (e: CustomEvent<boolean>) => void };
      "ui-button": LitToSolid<UiButton>;
      "ui-color-picker": LitToSolid<UiColorPicker> & {
        "on:update"?: (e: CustomEvent<string>) => void;
        "on:color-toggle"?: (e: CustomEvent<boolean>) => void;
      };
      "ui-upload-image": LitToSolid<UiUploadImage> & {
        "on:file-upload"?: (e: CustomEvent<File>) => void;
      };
    }
  }
}
