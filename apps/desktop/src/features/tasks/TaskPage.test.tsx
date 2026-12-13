// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { getRecipe, listSteps, listTasks } from "../../lib/api";
import type { RecipeDefinition, StepSpec, TaskSpec } from "../../lib/models";
import { useBatchStore } from "../../stores/batchStore";
import { useRunStore } from "../../stores/runStore";
import { useTaskStore } from "../../stores/taskStore";
import { TaskPage } from "./TaskPage";

vi.mock("@tauri-apps/api/webview", () => ({
  getCurrentWebview: () => ({
    onDragDropEvent: async () => () => undefined,
  }),
}));

vi.mock("../../lib/api", () => ({
  createProject: vi.fn(),
  getJobStatus: vi.fn(),
  getProject: vi.fn(),
  getRecipe: vi.fn(),
  inspectMedia: vi.fn(),
  listProjects: vi.fn().mockResolvedValue([]),
  listSteps: vi.fn(),
  listTasks: vi.fn(),
  runRecipePayload: vi.fn(),
  scanFiles: vi.fn(),
}));

vi.mock("../../lib/events", () => ({
  onEngineEvent: vi.fn().mockResolvedValue(() => undefined),
}));

vi.mock("../../lib/rpc", () => ({
  pickFiles: vi.fn().mockResolvedValue([]),
  pickFolder: vi.fn().mockResolvedValue(null),
  restartEngine: vi.fn(),
}));

vi.mock("../../lib/version", () => ({
  getAppVersion: vi.fn().mockResolvedValue("test"),
}));

const TASK: TaskSpec = {
  id: "fn_normalize",
  recipe_id: "fn_normalize",
  kind: "function",
  group: "字幕",
  order: 1,
  title: "规范字幕",
  description: "",
  inputs: [],
  requires_project: false,
};

const STEP: StepSpec = {
  id: "sub.normalize",
  title: "规范字幕",
  description: "",
  inputs: {},
  outputs: {},
  options_schema: {
    type: "object",
    properties: {
      line_length: { type: "integer", title: "行宽", default: 42 },
    },
  },
  requires_agent: false,
  deterministic: true,
};

const RECIPE: RecipeDefinition = {
  id: "fn_normalize",
  name: "规范字幕",
  version: 1,
  description: "",
  builtin: true,
  inputs: [],
  steps: [
    {
      id: "normalize",
      uses: "sub.normalize",
      needs: [],
      when: null,
      with: {},
      ui: {},
    },
  ],
  outputs: [],
  ui: { kind: "function" },
};

const READY = {
  state: "ready" as const,
  version: "test",
  protocol: 1,
  python: "3.15",
};

const listTasksMock = vi.mocked(listTasks);
const listStepsMock = vi.mocked(listSteps);
const getRecipeMock = vi.mocked(getRecipe);

beforeEach(() => {
  useTaskStore.getState().reset();
  useRunStore.getState().reset();
  useBatchStore.getState().reset();
  listTasksMock.mockReset();
  listStepsMock.mockReset();
  getRecipeMock.mockReset();
  getRecipeMock.mockResolvedValue(RECIPE);
});

afterEach(cleanup);

describe("TaskPage 运行选项加载", () => {
  it("引擎就绪后重新拉取步骤定义并渲染运行选项", async () => {
    // 模拟冷启动：挂载时引擎尚未就绪，tasks.list 失败一次；就绪后恢复。
    listTasksMock.mockRejectedValueOnce(new Error("引擎未运行")).mockResolvedValue([TASK]);
    listStepsMock.mockResolvedValue([STEP]);

    const { rerender } = render(<TaskPage engineStatus={{ state: "starting" }} />);

    await waitFor(() => expect(listTasksMock).toHaveBeenCalledTimes(1));
    expect(listStepsMock).not.toHaveBeenCalled();

    rerender(<TaskPage engineStatus={READY} />);

    expect(await screen.findByTestId("schema-field-line_length")).toBeTruthy();
    expect(listStepsMock).toHaveBeenCalledTimes(1);
  });

  it("引擎重启后重新拉取步骤定义", async () => {
    listTasksMock.mockResolvedValue([TASK]);
    listStepsMock.mockRejectedValueOnce(new Error("引擎连接已关闭")).mockResolvedValue([STEP]);

    const { rerender } = render(<TaskPage engineStatus={READY} />);

    expect(await screen.findByText("读取步骤定义失败：引擎连接已关闭")).toBeTruthy();

    rerender(<TaskPage engineStatus={{ state: "starting" }} />);
    rerender(<TaskPage engineStatus={READY} />);

    expect(await screen.findByTestId("schema-field-line_length")).toBeTruthy();
    expect(listStepsMock).toHaveBeenCalledTimes(2);
  });
});
