import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  cleanup,
} from "@testing-library/react";
import { ProfileEditForm } from "../components/profile/ProfileEditForm";

const profile = {
  id: "user-123",
  username: "alex",
  full_name: "Alex Morgan",
  bio: "Hello",
  interests: ["Music"],
  avatar_url: "https://example.com/old.png",
};
let onSave, onCancel;
const originalCreate = Object.getOwnPropertyDescriptor(URL, "createObjectURL");
const originalRevoke = Object.getOwnPropertyDescriptor(URL, "revokeObjectURL");
beforeEach(() => {
  onSave = vi.fn().mockResolvedValue(undefined);
  onCancel = vi.fn();
  Object.defineProperty(URL, "createObjectURL", {
    configurable: true,
    value: vi.fn(() => "blob:preview"),
  });
  Object.defineProperty(URL, "revokeObjectURL", {
    configurable: true,
    value: vi.fn(),
  });
});
afterEach(() => {
  cleanup();
  for (const [key, descriptor] of [
    ["createObjectURL", originalCreate],
    ["revokeObjectURL", originalRevoke],
  ]) {
    if (descriptor) Object.defineProperty(URL, key, descriptor);
    else delete URL[key];
  }
});
function setup() {
  return render(
    <ProfileEditForm profile={profile} onSave={onSave} onCancel={onCancel} />,
  );
}
function pick(container, file) {
  fireEvent.change(container.querySelector('input[type="file"]'), {
    target: { files: [file] },
  });
}
function save() {
  fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
}
const picture = () => new File(["picture"], "new.png", { type: "image/png" });

describe("profile editing", () => {
  it("shows saved fields and saves edited information with added and removed interests", async () => {
    setup();
    expect(screen.getByLabelText("Name")).toHaveValue(profile.full_name);
    for (const [label, value] of [
      ["Username", "updated_user"],
      ["Name", "Updated Name"],
      ["Bio", "New bio"],
    ]) {
      fireEvent.change(screen.getByLabelText(label), { target: { value } });
    }
    fireEvent.click(screen.getByRole("button", { name: "Music" }));
    fireEvent.click(screen.getByRole("button", { name: "Gaming" }));
    save();
    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith(
        expect.objectContaining({
          username: "updated_user",
          full_name: "Updated Name",
          bio: "New bio",
          interests: ["Gaming"],
        }),
        null,
      ),
    );
  });
  it("previews a photo and passes its file only when saved", async () => {
    const { container, unmount } = setup();
    const file = picture();
    pick(container, file);
    expect(container.querySelector("img")).toHaveAttribute(
      "src",
      "blob:preview",
    );
    expect(onSave).not.toHaveBeenCalled();
    save();
    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith(
        expect.objectContaining({ avatar_url: profile.avatar_url }),
        file,
      ),
    );
    unmount();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:preview");
  });
  it("undoes a selection and preserves the saved photo", async () => {
    const { container } = setup();
    pick(container, picture());
    fireEvent.click(screen.getByRole("button", { name: "Undo photo change" }));
    expect(container.querySelector("img")).toHaveAttribute(
      "src",
      profile.avatar_url,
    );
    save();
    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith(
        expect.objectContaining({ avatar_url: profile.avatar_url }),
        null,
      ),
    );
  });
  it("cancels without saving a selected picture", () => {
    const { container } = setup();
    pick(container, picture());
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalledOnce();
    expect(onSave).not.toHaveBeenCalled();
  });
  it.each([
    ["bad.txt", "text/plain", 2],
    ["large.png", "image/png", 1024 * 1024 + 1],
  ])("rejects %s without changing the preview", (name, type, size) => {
    const { container } = setup();
    pick(container, new File([new Uint8Array(size)], name, { type }));
    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(container.querySelector("img")).toHaveAttribute(
      "src",
      profile.avatar_url,
    );
    expect(URL.createObjectURL).not.toHaveBeenCalled();
    expect(onSave).not.toHaveBeenCalled();
  });
  it("blocks invalid usernames", () => {
    setup();
    fireEvent.change(screen.getByLabelText("Username"), {
      target: { value: "invalid name!" },
    });
    save();
    expect(screen.getByRole("alert")).toHaveTextContent("Username");
    expect(onSave).not.toHaveBeenCalled();
  });
  it("shows save errors and allows retrying", async () => {
    onSave.mockRejectedValueOnce(new Error("Upload failed"));
    setup();
    save();
    expect(await screen.findByRole("alert")).toHaveTextContent("Upload failed");
    expect(screen.getByRole("button", { name: "Save changes" })).toBeEnabled();
    save();
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(2));
  });
});
