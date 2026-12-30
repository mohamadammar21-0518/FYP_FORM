import {
  Component,
  lazy,
  Suspense,
  useState,
  useEffect,
  useRef,
  type ReactNode,
} from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Pause,
  Play,
  X,
  Award,
} from "lucide-react";
import "./achievement-gallery.css";
import "./certificate-studio.css";

export type GalleryAchievement = {
  id: number;
  title: string;
  category: string;
  date: string;
  issuer: string;
  contribution: string;
  hasEvidence: boolean;
  shared: boolean;
};
const Scene = lazy(() => import("./AchievementGalleryScene"));
class SceneBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

import type { AchievementEvidence } from "@shared/achievements";
import type { trpc } from "@/lib/trpc";
import { ZoomIn, ZoomOut, LockKeyhole, Users } from "lucide-react";

async function raster(file: AchievementEvidence, num: number) {
  if (file.mime !== "application/pdf")
    return {
      src: "data:" + file.mime + ";base64," + file.data,
      pages: 1,
      kind: file.kind,
    };
  const pdf = await import("pdfjs-dist");
  pdf.GlobalWorkerOptions.workerSrc = (
    await import("pdfjs-dist/build/pdf.worker.min.mjs?url")
  ).default;
  const task = pdf.getDocument({
    data: Uint8Array.from(atob(file.data), c => c.charCodeAt(0)),
    maxImageSize: 16777216,
  });
  try {
    const doc = await task.promise,
      page = await doc.getPage(num);
    const size = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({
      scale: 2000 / Math.max(size.width, size.height),
    });
    const canvas = document.createElement("canvas");
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    await page.render({ canvas, viewport }).promise;
    return { src: canvas.toDataURL(), pages: doc.numPages, kind: file.kind };
  } finally {
    await task.destroy();
  }
}
type Props = {
  practice?: import("./demoAwards").PracticeAward[];
  items: GalleryAchievement[];
  activeIndex: number;
  onSelect: (i: number) => void;
  onDownload: (id: number) => void;
  downloading?: boolean;
  loading?: boolean;
  error?: boolean;
  client?: ReturnType<typeof trpc.createClient>;
  sample?: AchievementEvidence;
};
export default function AchievementGallery(props: Props) {
  const { items, activeIndex, onSelect, loading, error } = props;
  const [paused, pause] = useState(false);
  const reduced = useReducedMotion();
  const active = items[activeIndex];
  const start = useRef<number | null>(null);
  const [flat, setFlat] = useState(false);
  const [tour,setTour]=useState(false);
  const motionOn = !paused && !reduced && !flat;
  const host = useRef<HTMLElement>(null);
  const [visible, show] = useState(false);
  useEffect(()=>{
    if(!tour||!visible||paused||reduced||items.length<2)return;
    const timer=window.setTimeout(()=>onSelect((activeIndex+1)%items.length),4800);
    return ()=>window.clearTimeout(timer);
  },[tour,visible,paused,reduced,activeIndex,items.length,onSelect]);
  useEffect(()=>{
    const strip=host.current?.querySelector<HTMLElement>(".vault-wall");
    const card=strip?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if(!strip||!card)return;
    const delta=card.getBoundingClientRect().left-strip.getBoundingClientRect().left;
    if(delta<0||delta+card.offsetWidth>strip.clientWidth)strip.scrollBy({left:delta,behavior:reduced?"auto":"smooth"});
  },[activeIndex,reduced]);
  useEffect(() => {
    const observer = new IntersectionObserver(entries =>
      show(entries[0].isIntersecting)
    );
    observer.observe(host.current!);
    return () => observer.disconnect();
  }, []);
  function step(n: number) {
    if (items.length > 1)
      onSelect((activeIndex + n + items.length) % items.length);
  }
  return (
    <section
      ref={host}
      className="vault"
      data-flat={flat || !!reduced}
      data-still={!motionOn}
      tabIndex={0}
      onClickCapture={e=>{if((e.target as HTMLElement).closest(".vault-frame,.vault-open,.vault-wall,.studio-wing"))setTour(false)}}
      aria-label="Your achievement gallery"
      onKeyDown={e => {
        if ((e.target as HTMLElement).closest("dialog")) return;
        if (e.key === "ArrowLeft") step(-1);
        if (e.key === "ArrowRight") step(1);
      }}
    >
      <header>
        <span>
          <Award size={19} />{" "}
          {props.practice
            ? "Demo portfolio · Sample awards"
            : "Achievement portfolio"}
        </span>
        <span>
          {items.length} achievements ·{" "}
          {items.filter(i => i.hasEvidence).length} attachments
        </span>
      </header>
      {props.practice && (
        <p className="studio-note">
          Practice changes reset when you leave. Nothing is shared with an
          advisor.
        </p>
      )}
      <div className="vault-stage">
        <div className="vault-copy" aria-live="polite">
          <small>{active?.category ?? "Personal portfolio"}</small>
          <AnimatePresence mode="wait">
            <motion.h2
              key={active?.id}
              initial={reduced ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
            >
              {loading
                ? "Loading collection…"
                : error
                  ? "Collection unavailable"
                  : (active?.title ?? "Your first achievement")}
            </motion.h2>
          </AnimatePresence>
          {active ? (
            <>
              <p>
                {active.issuer || "Personal achievement"} ·{" "}
                <time>{active.date}</time>
              </p>
              <span>
                {active.shared ? (
                  <Users size={15} />
                ) : (
                  <LockKeyhole size={15} />
                )}
                {active.shared ? "Shared with advisor" : "Private"}
              </span>
              <button
                className="vault-open"
                onClick={() =>
                  host.current
                    ?.querySelector<HTMLButtonElement>(".vault-frame")
                    ?.click()
                }
              >
                {active.hasEvidence ? "Open evidence" : "View details"}{" "}
                <ArrowUpRight size={17} />
              </button>
            </>
          ) : (
            !loading && (
              <a href="#student-achievements">
                {error ? "Go to retry" : "Add a certificate or achievement"} <ArrowRight size={16} aria-hidden="true" />
              </a>
            )
          )}
        </div>
        <div
          className="vault-art"
          onTouchStart={e => {
            start.current = e.touches[0].clientX;
          }}
          onTouchEnd={e => {
            if (start.current === null) return;
            const dx = e.changedTouches[0].clientX - start.current;
            if (Math.abs(dx) > 55) step(dx < 0 ? 1 : -1);
            start.current = null;
          }}
          onPointerMove={e => {
            if (!motionOn || e.pointerType !== "mouse") return;
            const b = e.currentTarget.getBoundingClientRect();
            e.currentTarget.style.setProperty(
              "--pitch",
              (0.5 - (e.clientY - b.top) / b.height) * 18 + "deg"
            );
            e.currentTarget.style.setProperty(
              "--tilt",
              ((e.clientX - b.left) / b.width - 0.5) * 24 + "deg"
            );
          }}
          onPointerLeave={e => {
            e.currentTarget.style.removeProperty("--tilt");
            e.currentTarget.style.removeProperty("--pitch");
          }}
        >
          {visible && !reduced && !flat && (
            <SceneBoundary>
              <Suspense fallback={null}>
                <Scene paused={paused} />
              </Suspense>
            </SceneBoundary>
          )}
          {!flat &&
            items.length > 1 &&
            [-1, 1].map(offset => {
              const index =
                (activeIndex + offset + items.length) % items.length;
              if (offset === 1 && items.length === 2) return null;
              return (
                <Miniature
                  key={offset+":"+items[index].id}
                  {...props}
                  item={items[index]}
                  index={index}
                  sample={props.practice?.[index]?.file ?? props.sample}
                  side={offset}
                />
              );
            })}
          {active ? (
            <Exhibit
              key={active.id}
              {...props}
              sample={props.practice?.[activeIndex]?.file ?? props.sample}
              active={active}
              visible={visible}
            />
          ) : (
            <Award size={110} />
          )}
        </div>
      </div>
      {items.length > 0 && (
        <div className="vault-wall" aria-label="All achievements">
          {items.map((item, i) => (
            <Miniature
              key={item.id}
              {...props}
              item={item}
              index={i}
              sample={props.practice?.[i]?.file ?? props.sample}
            />
          ))}
        </div>
      )}
      <footer>
        <button
          aria-label="Previous"
          disabled={items.length < 2}
          onClick={() => step(-1)}
        >
          <ArrowLeft />
        </button>
        <span>
          {active ? activeIndex + 1 : 0} / {items.length}
        </span>
        <button
          aria-label="Next"
          disabled={items.length < 2}
          onClick={() => step(1)}
        >
          <ArrowRight />
        </button>
        {!reduced && (
          <button aria-pressed={flat} onClick={() => setFlat(!flat)}>
            {flat ? "3D view" : "Flat view"}
          </button>
        )}
        {!reduced&&items.length>1&&<button aria-pressed={tour} onClick={()=>{pause(false);setTour(!tour)}}>{tour?"Stop slideshow":"Slideshow"}</button>}
        {!reduced && !flat && (
          <button aria-pressed={paused} onClick={() => {setTour(false);pause(!paused)}}>
            {paused ? <Play size={15} /> : <Pause size={15} />}
            {paused ? "Resume motion" : "Pause motion"}
          </button>
        )}
      </footer>
    </section>
  );
}

function Miniature({
  side,
  item,
  index,
  onSelect,
  activeIndex,
  sample,
  client,
}: Props & { item: GalleryAchievement; index: number; side?: number }) {
  const ref = useRef<HTMLButtonElement>(null);
  const [src, set] = useState("");
  useEffect(() => {
    if (!item.hasEvidence) return;
    let alive = true;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      void (async () => {
        const file =
          sample ??
          (await client?.studentPortal.achievementEvidence.query(item.id));
        if (!file || !alive) return;
        const image = new Image();
        image.src = (await raster(file, 1)).src;
        await image.decode();
        if (!alive) return;
        const canvas = document.createElement("canvas");
        canvas.width = 300;
        canvas.height = 190;
        const ratio = Math.min(300 / image.width, 190 / image.height);
        const w = image.width * ratio,
          h = image.height * ratio;
        canvas
          .getContext("2d")
          ?.drawImage(image, (300 - w) / 2, (190 - h) / 2, w, h);
        set(canvas.toDataURL());
      })().catch(() => {
        /* The full viewer offers retry and download. */
      });
    });
    observer.observe(ref.current!);
    return () => {
      alive = false;
      observer.disconnect();
    };
  }, [item.id, item.hasEvidence, client, sample]);
  return (
    <button
      type="button"
      ref={ref}
      className={side ? "studio-wing" : undefined}
      data-side={side}
      aria-label={side ? "Select " + item.title : undefined}
      aria-pressed={index === activeIndex}
      onClick={() => {
        onSelect(index);
        ref.current
          ?.closest(".vault")
          ?.querySelector(".vault-stage")
          ?.scrollIntoView({ block: "nearest" });
      }}
    >
      {src ? <img alt="" src={src} /> : <Award size={32} />}
      <strong>{item.title}</strong>
      <small>{item.date}</small>
    </button>
  );
}
function Exhibit({
  active,
  client,
  sample,
  onDownload,
  downloading,
  visible,
}: Props & { active: GalleryAchievement; visible: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [file, setFile] = useState<AchievementEvidence>();
  const [page, go] = useState(1),
    [zoom, scale] = useState(1),
    [attempt, retry] = useState(0);
  const [failed, fail] = useState(false);
  const [preview, set] = useState<Awaited<ReturnType<typeof raster>>>();
  const [cover, save] = useState("");
  useEffect(() => {
    if (!visible || !active.hasEvidence || file) return;
    let current = true;
    const request = sample
      ? Promise.resolve(sample)
      : client?.studentPortal.achievementEvidence.query(active.id);
    request
      ?.then(f => {
        if (current) setFile(f);
      })
      .catch(() => {
        if (current) fail(true);
      });
    return () => {
      current = false;
    };
  }, [visible, active.id, active.hasEvidence, client, sample, file, attempt]);
  useEffect(() => {
    if (!file) return;
    let current = true;
    set(undefined);
    raster(file, page)
      .then(p => {
        if (current) {
          set(p);
          if (page === 1) save(p.src);
        }
      })
      .catch(() => {
        if (current) fail(true);
      });
    return () => {
      current = false;
    };
  }, [file, page, attempt]);
  return (
    <>
      <button
        className="vault-frame"
        aria-label={"Open " + active.title}
        onClick={() => dialog.current?.showModal()}
      >
        {cover ? (
          <img src={cover} alt={file?.kind + " preview"} />
        ) : (
          <span>
            <Award size={48} />
            {active.hasEvidence
              ? failed
                ? "Preview unavailable"
                : "Preparing preview…"
              : active.title}
          </span>
        )}
      </button>
      <dialog
        ref={dialog}
        aria-label="Achievement details"
        onClose={() => {
          scale(1);
          go(1);
          fail(false);
          retry(n => n + 1);
        }}
      >
        <header>
          <strong>{active.title}</strong>
          <button
            autoFocus
            aria-label="Close"
            onClick={() => dialog.current?.close()}
          >
            <X />
          </button>
        </header>
        {active.hasEvidence && (
          <>
            <div className="vault-reader">
              {failed ? (
                <button
                  onClick={() => {
                    fail(false);
                    retry(n => n + 1);
                  }}
                >
                  Preview unavailable · Retry
                </button>
              ) : preview ? (
                <img
                  style={{ width: zoom * 100 + "%" }}
                  src={preview.src}
                  alt={preview.kind + " page " + page}
                />
              ) : (
                <p role="status">Preparing preview…</p>
              )}
            </div>
            <footer>
              {preview && preview.pages > 1 && (
                <>
                  <button disabled={page === 1} onClick={() => go(page - 1)}>
                    Previous page
                  </button>
                  {page} / {preview.pages}
                  <button
                    disabled={page === preview.pages}
                    onClick={() => go(page + 1)}
                  >
                    Next page
                  </button>
                </>
              )}
              <span>
                <button
                  aria-label="Zoom out"
                  disabled={zoom <= 1}
                  onClick={() => scale(zoom - 0.5)}
                >
                  <ZoomOut />
                </button>
                {zoom * 100}%
                <button
                  aria-label="Zoom in"
                  disabled={zoom >= 3}
                  onClick={() => scale(zoom + 0.5)}
                >
                  <ZoomIn />
                </button>
              </span>
              <button
                disabled={downloading}
                onClick={() => onDownload(active.id)}
              >
                {downloading ? "Preparing…" : "Download evidence"}
              </button>
            </footer>
          </>
        )}
        <article>
          <small>
            {active.category} · {active.date}
          </small>
          <h3>{active.issuer}</h3>
          <p>{active.contribution || "No description added."}</p>
        </article>
      </dialog>
    </>
  );
}
