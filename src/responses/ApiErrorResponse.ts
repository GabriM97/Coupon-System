import { ApiResponse } from "./ApiResponse.js";

export class ApiErrorResponse extends ApiResponse<null> {
  constructor(
    public code: number,
    public message: string,
  ) {
    super(undefined, false, code);
  }
}
