// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { cleanup, render, waitFor } from "@testing-library/react";
import type { EngineStatus } from "./lib/rpc";

const mocks = vi.hoisted(() => ({
  listProjects: vi.fn(),
  statusHandlers: [] as Array<(status: EngineStatus) => void>,
}));

vi.mock("./lib/api", () => ({
  deleteProject: vi.fn(),
  getProject: vi.fn(),
  listProjects: mocks.listProjects,
  renameProject: vi.fn(),
}));

vi.mock("./lib/rpc", () => ({
  getEngineStatus: vi.fn(() => Promise.resolve({ state: "starting" })),
}));

vi.mock("./lib/events", () => ({
  onEngineStatus: vi.fn((handler: (status: EngineStatus) => void) => {
    mocks.statusHandlers.push(handler);
    return Promise.resolve(() => {});
  }),
  onEngineEvent: vi.fn(() => Promise.resolve(() => {})),
}));

vi.mock("./features/tasks/TaskPage", () => ({
  TaskPage: () => <div data-testid="task-page" />,
}));
vi.mock("./features/editor/EditorPage", () => ({
  EditorPage: () => <div data-testid="editor-page" />,
}));
vi.mock("./features/review/ReviewPage", () => ({
  ReviewPage: () => <div data-testid="review-page" />,
}));
vi.mock("./features/settings/SettingsPage", () => ({
  SettingsPage: () => <div data-testid="settings-page" />,
}));

import App from "./App";
import { useProjectStore } from "./stores/projectStore";

const READY: EngineStatus = {
  state: "ready",
  version: "test",
  protocol: 1,
  python: "3.15",
};

beforeEach(() => {
  mocks.listProjects.mockReset();
  mocks.listProjects.mockResolvedValue([]);
  mocks.statusHandlers.length = 0;
  useProjectStore.setState({
    projects: [],
    active: null,
    loading: false,
    lastError: null,
    deletingId: null,
    preferredProjectId: null,
  });
});

afterEach(cleanup);

describe("App 引擎状态编排", () => {
  it("引擎就绪后重新拉取项目列表并清除启动期错误", async () => {
    // 模拟引擎未启动时提前刷新留下的错误。
    useProjectStore.setState({ lastError: "引擎未运行" });

    render(<App />);
    await waitFor(() => expect(mocks.statusHandlers).toHaveLength(1));
    expect(mocks.listProjects).not.toHaveBeenCalled();

    act(() => {
      mocks.statusHandlers[0]?.(READY);
    });

    await waitFor(() => expect(mocks.listProjects).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(useProjectStore.getState().lastError).toBeNull());
  });
});
