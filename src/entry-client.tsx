// @refresh reload
import { mount, StartClient } from "@solidjs/start/client";

import "./components/ui/UiSelect";
import "./components/ui/UiSlider";
import "./components/ui/UiCheckbox";
import "./components/ui/UiButton";
import "./components/ui/UiUploadImage";
import "./components/ui/UiToolHeader";
import "./components/ui/UiImageCanvas";
import "./components/ui/UiToggle";
import "./components/ui/UiColorPicker";
import "./components/ui/UiNumberInput";

mount(() => <StartClient />, document.getElementById("app")!);
