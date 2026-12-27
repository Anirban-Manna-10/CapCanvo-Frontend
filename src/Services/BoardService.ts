import { apiClient } from "../lib/apiClient";
import type {
  AddBoardMemberRequest,
  AssignableBoardRole,
  Board,
  BoardMember,
  BoardType,
  CreateBoardRequest,
  RegenerateCodeResponse,
} from "../types/board.types";

const baseUrl = "/api/boards";

export const BoardService = {
  createBoard: (data: CreateBoardRequest) => apiClient.post<Board>(baseUrl, data),

  getBoards: (type?: BoardType) =>
    apiClient.get<Board[]>(baseUrl, {
      params: type ? { type } : undefined,
    }),

  getPublicBoards: () => apiClient.get<Board[]>(`${baseUrl}/public`),

  getBoard: (boardId: string) => apiClient.get<Board>(`${baseUrl}/${boardId}`),

  updateBoardType: (boardId: string, type: BoardType) =>
    apiClient.patch<Board>(`${baseUrl}/${boardId}/type`, { type }),

  regenerateShareCode: (boardId: string) =>
    apiClient.post<RegenerateCodeResponse>(`${baseUrl}/${boardId}/regenerate-code`),

  joinBoard: (shareToken: string) =>
    apiClient.post<Board>(`${baseUrl}/join`, { shareToken }),

  getMembers: (boardId: string) =>
    apiClient.get<BoardMember[]>(`${baseUrl}/${boardId}/members`),

  addMember: (boardId: string, data: AddBoardMemberRequest) =>
    apiClient.post<BoardMember>(`${baseUrl}/${boardId}/members`, data),

  updateMemberRole: (boardId: string, memberUserId: string, role: AssignableBoardRole) =>
    apiClient.patch<BoardMember>(`${baseUrl}/${boardId}/members/${memberUserId}/role`, { role }),

  removeMember: (boardId: string, memberUserId: string) =>
    apiClient.delete<void>(`${baseUrl}/${boardId}/members/${memberUserId}`),
};
