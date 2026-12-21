import { StrictMode, useEffect, useRef, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import Background from "./components/Background";
import { ThemeProvider, useTheme } from "./theme/ThemeProvider";
import { Surface } from "./components/Surface";
import Validate from "./utils/validation";
import { Form } from "./components/Form";
import Tabs from "./components/Tab";
import Header from "./components/Header";
import Sidebar from "./components/Sidebar";
import Accordion from "./components/Accordion";
import { Gestures } from "./components/Gestures";
import { Alert } from "./components/Alert";
import { Button } from "./components/Button";
import { Switch } from "./components/Switch";
import { Select } from "./components/Select";
import { useMediaQuery } from "./hooks/useMediaQuery";
import { Slider } from "./components/Slider";
import { Spinner } from "./components/Spinner";
import { RadioGroup } from "./components/Radio";
import { ProgressBar } from "./components/ProgressBar";
import { Tooltip, type TooltipPosition } from "./components/Tooltip";
import { showAlert, showDrawer, showModal } from "./utils/dialogs";
import { showToast } from "./utils/toasts";
import { instantiate } from "./utils/portal";
import { Modal } from "./components/Modal";
import { get, HttpError } from "./utils/http";
import Logo from "./assets/logo.png";
import darkLogo from "./assets/darklogo.png";
import {
  UnicornialColorPicker,
  UnicornialDatePicker,
  UnicornialFileInput,
  UnicornialImageInput,
  UnicornialPassword,
  UnicornialSelect,
  UnicornialTextArea,
} from "./components/UnicornialFields";
import { UnicornialInput } from "./components/UnicornialInput";
import { Sortable } from "./components/Sortable";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider config={{ theme: { dark: { enabled: initialDark() } } }}>
      <Main />
    </ThemeProvider>
  </StrictMode>,
);

/** Dark mode requested in the URL (#section?mode=dark). */
function initialDark() {
  return new URLSearchParams(window.location.hash.split("?")[1]).get("mode") === "dark";
}

// layout helpers ------------------------------------------------------------------------------------

function Card({
  title,
  description,
  look,
  code,
  className = "",
  children,
}: {
  title: string;
  description?: string;
  look?: string;
  /** Usage snippet, shown in a collapsible block. */
  code?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Surface themeVariant={look} className={`flex flex-col gap-3 ${className}`}>
      <div>
        <h3 className="font-semibold">{title}</h3>
        {description && <p className="text-sm opacity-70">{description}</p>}
      </div>
      {children}
      {code && (
        <details className="text-sm">
          <summary className="cursor-pointer select-none opacity-70 hover:opacity-100">
            Code
          </summary>
          <pre className="mt-2 overflow-x-auto rounded-md bg-hover p-3 text-xs">
            <code className="font-mono">{code}</code>
          </pre>
        </details>
      )}
    </Surface>
  );
}

function Row({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-2">{children}</div>;
}

function Grid({ children }: { children: ReactNode }) {
  // Columns follow the width of the nearest @container, so a section also fits half a page.
  return <div className="grid gap-4 grid-cols-1 @3xl:grid-cols-2 items-start">{children}</div>;
}

// sections ------------------------------------------------------------------------------------------

interface SectionProps {
  look?: string;
}

function ButtonsSection({ look }: SectionProps) {
  return (
    <Grid>
      <Card
        title="Variants"
        look={look}
        code={`<Button variant="outline" size="sm" themeVariant="glass">
  Save
</Button>`}
      >
        <Row>
          {(["primary", "secondary", "outline", "ghost"] as const).map((variant) => (
            <Button key={variant} variant={variant} themeVariant={look}>
              {variant}
            </Button>
          ))}
        </Row>
      </Card>
      <Card title="Sizes" look={look}>
        <Row>
          {(["sm", "md", "lg"] as const).map((size) => (
            <Button key={size} size={size} themeVariant={look}>
              Size {size}
            </Button>
          ))}
        </Row>
      </Card>
      <Card title="Disabled" look={look}>
        <Row>
          {(["primary", "secondary", "outline", "ghost"] as const).map((variant) => (
            <Button key={variant} variant={variant} themeVariant={look} disabled>
              {variant}
            </Button>
          ))}
        </Row>
      </Card>
    </Grid>
  );
}

function FormsSection({ look }: SectionProps) {
  return (
    <Form
      initialValues={{}}
      onSubmit={(_values, hasErrors) =>
        hasErrors
          ? showToast("Fix the highlighted fields.", "error", undefined, undefined, look)
          : showToast("Form submitted.", "success", undefined, undefined, look)
      }
    >
      <Grid>
        <Card title="Text" description="Inputs with validation" look={look}>
          <UnicornialInput
            themeVariant={look}
            label="Email"
            name="email"
            placeholder="you@example.com"
            validator={Validate.email()}
          />
          <UnicornialPassword
            themeVariant={look}
            name="password"
            label="Password"
            placeholder="At least 6 characters"
            validator={Validate.minLength(6)}
          />
          <UnicornialTextArea
            themeVariant={look}
            name="message"
            label="Message"
            placeholder="Write something..."
            validator={Validate.required()}
          />
        </Card>
        <Card title="Pickers" look={look}>
          <UnicornialSelect
            themeVariant={look}
            name="country"
            label="Country"
            validator={Validate.required()}
            options={[
              { value: "mx", label: "Mexico" },
              { value: "es", label: "Spain" },
              { value: "ar", label: "Argentina" },
              { value: "co", label: "Colombia", disabled: true },
            ]}
          />
          <UnicornialDatePicker
            themeVariant={look}
            name="date"
            label="Date"
            format="DD MMM YYYY"
            validator={Validate.required()}
          />
          <UnicornialColorPicker themeVariant={look} name="color" label="Color" format="oklch" />
        </Card>
        <Card title="Files" look={look}>
          <UnicornialFileInput themeVariant={look} name="document" label="Document" />
          <UnicornialImageInput
            themeVariant={look}
            name="avatar"
            label="Avatar"
            aspectRatio={1}
            borderRadius={50}
          />
        </Card>
        <Card
          title="Submit"
          description="Shows every validation error at once"
          look={look}
          code={`<Form initialValues={{}} onSubmit={(values, hasErrors) => { /* ... */ }}>
  <UnicornialInput name="email" validator={Validate.email()} />
  <Button type="submit">Submit</Button>
</Form>`}
        >
          <Row>
            <Button type="submit" themeVariant={look}>
              Submit
            </Button>
            <Button type="reset" variant="outline" themeVariant={look}>
              Reset
            </Button>
          </Row>
        </Card>
      </Grid>
    </Form>
  );
}

function ControlsSection({ look }: SectionProps) {
  const [progress, setProgress] = useState(40);

  return (
    <Grid>
      <Card title="Switch & radio" look={look}>
        <Switch themeVariant={look} label="Notifications" defaultChecked />
        <Switch themeVariant={look} label="Disabled" disabled />
        <RadioGroup
          themeVariant={look}
          label="Plan"
          defaultValue="free"
          orientation="horizontal"
          options={[
            { value: "free", label: "Free" },
            { value: "pro", label: "Pro" },
            { value: "team", label: "Team" },
          ]}
        />
      </Card>
      <Card title="Slider & spinner" look={look}>
        <Slider themeVariant={look} label="Volume" showValue defaultValue={30} />
        <Spinner themeVariant={look} label="Quantity" min={0} max={10} defaultValue={1} />
      </Card>
      <Card title="Progress" look={look}>
        <ProgressBar themeVariant={look} label="Upload" showValue value={progress} />
        <Row>
          <Button
            type="button"
            variant="outline"
            size="sm"
            themeVariant={look}
            onClick={() => setProgress((p) => Math.max(0, p - 10))}
          >
            -10
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            themeVariant={look}
            onClick={() => setProgress((p) => Math.min(100, p + 10))}
          >
            +10
          </Button>
        </Row>
        <ProgressBar themeVariant={look} label="Loading" indeterminate />
      </Card>
    </Grid>
  );
}

function FeedbackSection({ look }: SectionProps) {
  return (
    <Grid>
      <Card title="Alerts" look={look}>
        <div className="flex flex-col gap-2">
          <Alert variant="info" themeVariant={look}>
            This is an informational message.
          </Alert>
          <Alert variant="success" themeVariant={look}>
            Your changes were saved.
          </Alert>
          <Alert variant="warning" themeVariant={look}>
            This is a warning message.
          </Alert>
          <Alert variant="error" themeVariant={look}>
            Something went wrong.
          </Alert>
        </div>
      </Card>
      <Card
        title="Toasts"
        description="showToast()"
        look={look}
        code={`showToast("Saved", "success", onClick?, 4000, themeVariant?);`}
      >
        <Row>
          {(["info", "success", "warning", "error"] as const).map((color) => (
            <Button
              key={color}
              type="button"
              variant="outline"
              size="sm"
              themeVariant={look}
              onClick={() =>
                showToast(
                  `This is a ${color} toast.`,
                  color,
                  () => console.log(`${color} toast clicked`),
                  undefined,
                  look,
                )
              }
            >
              {color}
            </Button>
          ))}
        </Row>
      </Card>
      <Card
        title="Alert dialogs"
        description="showAlert() resolves on confirm / reject"
        look={look}
        code={`showAlert("warning", "Are you sure?")
  .onConfirm(() => remove())
  .onReject(() => keep());`}
      >
        <Row>
          {(["info", "success", "warning", "error"] as const).map((type) => (
            <Button
              key={type}
              type="button"
              variant="outline"
              size="sm"
              themeVariant={look}
              onClick={() =>
                showAlert(type, `This is a ${type} alert.`, look)
                  .onConfirm(() => console.log(`${type} confirmed`))
                  .onReject(() => console.log(`${type} rejected`))
              }
            >
              {type}
            </Button>
          ))}
        </Row>
      </Card>
    </Grid>
  );
}

function TooltipDemo({ position, look }: { position: TooltipPosition; look?: string }) {
  const anchor = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        ref={anchor}
        type="button"
        variant="secondary"
        size="sm"
        themeVariant={look}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
      >
        {position}
      </Button>
      <Tooltip anchorRef={anchor} position={position} open={open} themeVariant={look}>
        Tooltip on the {position}
      </Tooltip>
    </>
  );
}

function OverlaysSection({ look }: SectionProps) {
  return (
    <Grid>
      <Card
        title="Modal"
        description="showModal()"
        look={look}
        code={`showModal("Title", <p>Content</p>, onClose?, themeVariant?);`}
      >
        <Row>
          <Button
            type="button"
            themeVariant={look}
            onClick={() =>
              showModal(
                "Hello from the portal",
                <p>This modal was created with showModal().</p>,
                undefined,
                look,
              )
            }
          >
            Open modal
          </Button>
        </Row>
      </Card>
      <Card
        title="Drawer"
        description="showDrawer() from any side"
        look={look}
        code={`showDrawer("Title", <p>Content</p>, onClose?, themeVariant?, "left");`}
      >
        <Row>
          {(["left", "right", "top", "bottom"] as const).map((side) => (
            <Button
              key={side}
              type="button"
              variant="outline"
              size="sm"
              themeVariant={look}
              onClick={() =>
                showDrawer(
                  `Drawer ${side}`,
                  <p>This drawer was created with showDrawer().</p>,
                  undefined,
                  look,
                  side,
                )
              }
            >
              {side}
            </Button>
          ))}
        </Row>
      </Card>
      <Card
        title="Solid surface"
        description={'className="solid" on a Surface or a Modal. It only changes the glass look.'}
        look={look}
        className="solid"
        code={`<Surface themeVariant="glass" className="solid">...</Surface>

// showModal() takes no className, so render the Modal with instantiate()
instantiate(({ close }) => (
  <Modal title="Title" themeVariant="glass" className="solid" onClose={close}>
    <p>Content</p>
  </Modal>
));`}
      >
        <Row>
          <Button
            type="button"
            themeVariant={look}
            onClick={() =>
              instantiate(({ close }) => (
                <Modal title="Solid modal" themeVariant={look} className="solid" onClose={close}>
                  <p>This modal uses className="solid".</p>
                </Modal>
              ))
            }
          >
            Open solid modal
          </Button>
        </Row>
      </Card>
      <Card title="Tooltip" description="Hover or focus each button" look={look}>
        <Row>
          {(["top", "bottom", "left", "right"] as const).map((position) => (
            <TooltipDemo key={position} position={position} look={look} />
          ))}
        </Row>
      </Card>
    </Grid>
  );
}

function NavigationSection({ look }: SectionProps) {
  const [underline, setUnderline] = useState(0);
  const [pills, setPills] = useState(0);
  const labels = ["Overview", "Activity", "Settings"];

  return (
    <Grid>
      <Card title="Tabs: underline" look={look}>
        <Tabs variant="underline" themeVariant={look} onChange={setUnderline}>
          {labels.map((label) => (
            <Tabs.Item key={label}>{label}</Tabs.Item>
          ))}
        </Tabs>
        <p className="text-sm opacity-60">Selected: {labels[underline]}</p>
      </Card>
      <Card title="Tabs: pills" look={look}>
        <Tabs variant="pills" themeVariant={look} onChange={setPills}>
          {labels.map((label) => (
            <Tabs.Item key={label}>{label}</Tabs.Item>
          ))}
        </Tabs>
        <p className="text-sm opacity-60">Selected: {labels[pills]}</p>
      </Card>
      <Card title="Accordion: single" look={look}>
        <Accordion themeVariant={look} defaultValue={["one"]}>
          <Accordion.Item value="one" title="What is Unicornial UI?">
            A small, themeable React component library.
          </Accordion.Item>
          <Accordion.Item value="two" title="Is it accessible?">
            Items expose aria-expanded and aria-controls.
          </Accordion.Item>
          <Accordion.Item value="three" title="Disabled item" disabled>
            You can't see this.
          </Accordion.Item>
        </Accordion>
      </Card>
      <Card title="Accordion: multiple" look={look}>
        <Accordion type="multiple" themeVariant={look} defaultValue={["a", "b"]}>
          <Accordion.Item value="a" title="First">
            Several items can stay open at once.
          </Accordion.Item>
          <Accordion.Item value="b" title="Second">
            This one starts open too.
          </Accordion.Item>
          <Accordion.Item value="c" title="Third">
            Closed until you click it.
          </Accordion.Item>
        </Accordion>
      </Card>
    </Grid>
  );
}

function InteractionSection({ look }: SectionProps) {
  const [lastGesture, setLastGesture] = useState("none");
  const [request, setRequest] = useState("not sent");

  const sendRequest = async () => {
    try {
      await get("/api/ping", { q: "demo" }, true);
      setRequest("ok");
    } catch (error) {
      setRequest(error instanceof HttpError ? `HttpError ${error.status}` : String(error));
    }
  };

  return (
    <Grid>
      <Card title="Gestures" description="Tap, double tap or swipe inside the box" look={look}>
        <Gestures
          className="h-32 flex items-center justify-center rounded-md border border-dashed select-none"
          onTap={() => setLastGesture("tap")}
          onDoubleTap={() => setLastGesture("double tap")}
          onSwipeLeft={() => setLastGesture("swipe left")}
          onSwipeRight={() => setLastGesture("swipe right")}
          onSwipeUp={() => setLastGesture("swipe up")}
          onSwipeDown={() => setLastGesture("swipe down")}
        >
          Last gesture: <strong className="ml-1">{lastGesture}</strong>
        </Gestures>
      </Card>
      <Card
        title="HTTP"
        description="get() with requireAuth, reads env.apiUrl. There is no backend here, so an error is the expected result."
        look={look}
        code={`const data = await get<User>("/api/me", undefined, true);`}
      >
        <Row>
          <Button
            type="button"
            variant="outline"
            size="sm"
            themeVariant={look}
            onClick={sendRequest}
          >
            get("/api/ping")
          </Button>
          <span className="text-sm opacity-70">{request}</span>
        </Row>
      </Card>
    </Grid>
  );
}

function SortableDemo({ look }: SectionProps) {
  const [items, setItems] = useState([
    { id: "a", name: "Tacos" },
    { id: "b", name: "Burritos" },
    { id: "c", name: "Quesadillas" },
    { id: "d", name: "Bebidas" },
  ]);
  return (
    <Card
      title="Sortable"
      description="Drag the handle with mouse or touch, or focus it and use space + arrows."
      look={look}
      code={`<Sortable
  items={items}
  getId={(item) => item.id}
  getLabel={(item) => item.name}
  onReorder={(ids) => setItems(ids.map((id) => byId[id]))}
  renderItem={(item, { handleProps, dragging }) => (
    <div><span {...handleProps}>⠿</span> {item.name}</div>
  )}
/>`}
    >
      <Sortable
        className="gap-2"
        items={items}
        getId={(item) => item.id}
        getLabel={(item) => item.name}
        onReorder={(ids) => setItems(ids.map((id) => items.find((item) => item.id === id)!))}
        renderItem={(item, { handleProps, dragging }) => (
          <div
            className={`flex items-center gap-3 rounded-md border p-2 bg-hover ${dragging ? "shadow-lg" : ""}`}
          >
            <span {...handleProps} className="px-1 rounded focus-visible:outline-2">
              ⠿
            </span>
            {item.name}
          </div>
        )}
      />
    </Card>
  );
}

function DragSection({ look }: SectionProps) {
  return (
    <Grid>
      <SortableDemo look={look} />
    </Grid>
  );
}

// page ----------------------------------------------------------------------------------------------

const sections = [
  { id: "buttons", label: "Buttons", Component: ButtonsSection },
  { id: "forms", label: "Forms", Component: FormsSection },
  { id: "controls", label: "Controls", Component: ControlsSection },
  { id: "feedback", label: "Feedback", Component: FeedbackSection },
  { id: "overlays", label: "Overlays", Component: OverlaysSection },
  { id: "navigation", label: "Navigation", Component: NavigationSection },
  { id: "interaction", label: "Interaction", Component: InteractionSection },
  { id: "drag", label: "Drag & drop", Component: DragSection },
];

const looks = [undefined, "glass"];

/** Soft color blobs so the glass look has something to blur. */
const glassBackdrop =
  "radial-gradient(45% 40% at 15% 10%, rgba(125, 211, 252, 0.5), transparent), radial-gradient(40% 45% at 85% 25%, rgba(192, 132, 252, 0.5), transparent), radial-gradient(50% 50% at 60% 95%, rgba(99, 102, 241, 0.4), transparent)";

/** Section, look and compare flag from the URL hash (#forms?look=glass&compare=1). */
function readHash() {
  const [id, query = ""] = window.location.hash.slice(1).split("?");
  const params = new URLSearchParams(query);
  const look = params.get("look") ?? undefined;
  return {
    sectionId: sections.some((section) => section.id === id) ? id : sections[0].id,
    look: looks.includes(look) ? look : undefined,
    compare: params.get("compare") === "1",
  };
}

function Main() {
  const { currentColors, dark, setDarkMode } = useTheme();
  const [sectionId, setSectionId] = useState(() => readHash().sectionId);
  const [look, setLook] = useState<string | undefined>(() => readHash().look);
  const [compare, setCompare] = useState(() => readHash().compare);
  const [collapsed, setCollapsed] = useState(false);
  const narrow = useMediaQuery("(max-width: 767px)");
  const active = sections.find((section) => section.id === sectionId) ?? sections[0];
  const glassPage = look === "glass" && !compare;

  // Keep the URL in sync, so a refresh or a shared link opens the same view.
  useEffect(() => {
    const params = new URLSearchParams();
    if (look) params.set("look", look);
    if (dark.enabled) params.set("mode", "dark");
    if (compare) params.set("compare", "1");
    const query = params.toString();
    window.history.replaceState(null, "", `#${sectionId}${query ? `?${query}` : ""}`);
  }, [sectionId, look, dark.enabled, compare]);

  return (
    <div
      className="h-screen flex flex-col"
      style={{
        backgroundColor: currentColors.background,
        color: currentColors.text,
        backgroundImage: glassPage ? glassBackdrop : undefined,
      }}
    >
      <Header themeVariant={look} className="z-10">
        <Header.Logo
          src={Logo}
          darkSrc={darkLogo}
          alt="Logo"
          title={narrow ? "" : "Unicornial-UI"}
        />
        <div className="ml-auto flex items-center gap-3 sm:gap-4">
          <div className="hidden md:flex items-center gap-1" role="group" aria-label="Look">
            {looks.map((name) => (
              <Button
                key={name ?? "default"}
                type="button"
                size="sm"
                variant={look === name ? "primary" : "ghost"}
                aria-pressed={look === name}
                disabled={compare}
                onClick={() => setLook(name)}
              >
                {name ?? "default"}
              </Button>
            ))}
          </div>
          <Select
            aria-label="Look"
            className="md:hidden w-28"
            value={look ?? "default"}
            options={looks.map((name) => ({ value: name ?? "default", label: name ?? "default" }))}
            onChange={(value) => setLook(value === "default" ? undefined : value)}
            disabled={compare}
          />
          <div className="hidden lg:block">
            <Switch label="Compare" checked={compare} onChange={setCompare} />
          </div>
          <Switch
            themeVariant={look}
            label={narrow ? undefined : "Dark"}
            aria-label="Dark mode"
            checked={dark.enabled}
            onChange={setDarkMode}
          />
        </div>
      </Header>

      <div className={`flex flex-1 min-h-0 ${glassPage ? "pt-20" : "pt-16"}`}>
        <Sidebar
          themeVariant={look}
          collapsed={narrow || collapsed}
          onCollapsedChange={setCollapsed}
        >
          <Sidebar.Header title="Components" collapsible={!narrow} />
          {sections.map((section) => (
            <Sidebar.Button
              key={section.id}
              active={section.id === active.id}
              icon={
                <span
                  aria-hidden="true"
                  className="w-5 h-5 rounded-md flex items-center justify-center text-xs font-semibold bg-hover"
                >
                  {section.label[0]}
                </span>
              }
              onClick={() => setSectionId(section.id)}
            >
              {section.label}
            </Sidebar.Button>
          ))}
        </Sidebar>

        <Background
          variant="dots-grid"
          size={24}
          color="#88888822"
          mask="none"
          className="flex-1 min-w-0 overflow-auto"
        >
          <main
            className={`w-full mx-auto p-6 flex flex-col gap-6 ${compare ? "max-w-7xl" : "max-w-5xl"}`}
          >
            <div>
              <h1 className="text-2xl font-bold">{active.label}</h1>
              <p className="text-sm opacity-70">
                {compare
                  ? `Comparing ${looks.map((name) => name ?? "default").join(" and ")}`
                  : `Look: ${look ?? "default"}`}{" "}
                · {dark.enabled ? "dark" : "light"}
              </p>
            </div>
            {compare ? (
              <div className="grid gap-6 grid-cols-1 xl:grid-cols-2">
                {looks.map((name) => (
                  <section
                    key={name ?? "default"}
                    aria-label={`${name ?? "default"} look`}
                    className="@container min-w-0 flex flex-col gap-4 rounded-xl border p-4"
                    style={{
                      borderColor: currentColors.border,
                      backgroundImage: name === "glass" ? glassBackdrop : undefined,
                    }}
                  >
                    <h2 className="text-sm font-semibold">{name ?? "default"}</h2>
                    <active.Component look={name} />
                  </section>
                ))}
              </div>
            ) : (
              <div className="@container">
                <active.Component look={look} />
              </div>
            )}
          </main>
        </Background>
      </div>
    </div>
  );
}
