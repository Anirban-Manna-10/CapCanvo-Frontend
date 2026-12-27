import type { BoardElement } from "./canvas.types";

export type BoardType = "Private" | "Public";
export type BoardRole = "Owner" | "Editor" | "Viewer";
export type AssignableBoardRole = Exclude<BoardRole, "Owner">;

export interface Board {
  id: string;
  title: string;
  ownerId: string;
  ownerName: string;
  shareToken: string;
  type: BoardType;
  currentUserRole: BoardRole;
  createdAt: string;
  updatedAt: string;
  elements: BoardElement[];
}

export interface CreateBoardRequest {
  title: string;
  type?: BoardType;
}

export interface BoardMember {
  id: string;
  boardId: string;
  userId: string;
  userName: string;
  email: string;
  avatarUrl?: string;
  role: BoardRole;
  joinedAt: string;
}

export interface UpdateBoardTypeRequest {
  type: BoardType;
}

export interface RegenerateCodeResponse {
  shareToken: string;
}

export interface JoinBoardRequest {
  shareToken: string;
}

export interface AddBoardMemberRequest {
  email: string;
  role: AssignableBoardRole;
}

export interface UpdateMemberRoleRequest {
  role: AssignableBoardRole;
}

export interface ActiveUser {
  connectionId: string;
  userId: string;
  userName: string;
  avatarUrl?: string | null;
}
