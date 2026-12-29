# 调度接口参数

```ts
export const directorKey: "video-director";
export type DirectorInput = {
  brief?: string;
  name?: string;
  reference?: string;
  feedback?: string;
  effects?: string;
  method?: string;
  sound?: string;
  format?: string;
  voiceId?: string;
  roles?: Record<string, string>;
  attachments?: { role: string }[];
  skills?: string[];
  autoDirector?: boolean;
};
export type DirectorContext = {
  stage?: number;
  preview?: boolean;
  task?: {
    reference?: boolean;
    links?: string[];
    local?: boolean;
    analyzeOnly?: boolean;
  };
};
export function selectSkills(
  project: DirectorInput,
  skills: {
    key: string;
    remote?: string;
    delegates?: boolean;
    custom?: boolean;
    triggers?: string[];
  }[],
  context?: DirectorContext,
): {
  enabled: boolean;
  goal: string;
  steps: {
    key: string;
    role: "主技能" | "手选" | "辅助" | "前置";
    why: string;
  }[];
};

export function shotMode(
  project: DirectorInput,
  context?: DirectorContext,
): "off" | "design" | "execute";
export type Shot = {
  id: string;
  start: number;
  end: number;
  action: string;
  focus?: string;
  result?: string;
  motion?: string;
  transition?: string;
  sound?: string;
  narration?: string;
};
export type ShotPlan = {
  mode: ReturnType<typeof shotMode>;
  shots: (Pick<Shot, "id" | "start" | "end"> &
    Pick<ReturnType<typeof selectSkills>, "steps"> & {
      missingDesign?: string[];
    })[];
};
export function selectShots(
  project: DirectorInput,
  skills: Parameters<typeof selectSkills>[1],
  shots: Shot[],
  context?: DirectorContext,
): ShotPlan;
type Receipt = { status: "applied" | "skipped"; detail: string };
export function invokeShots(
  plan: ShotPlan,
  invoke: (
    shot: ShotPlan["shots"][number],
    step: ReturnType<typeof selectSkills>["steps"][number],
  ) => Receipt | Promise<Receipt>,
): Promise<
  {
    id: string;
    key: string;
    status: Receipt["status"] | "failed";
    detail: string;
  }[]
>;

```
