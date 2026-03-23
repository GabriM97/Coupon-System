import { ApiErrorResponse } from "./ApiErrorResponse.js";

export class GenericErrorResponse extends ApiErrorResponse {
  constructor() {
    super(500, "Something went wrong!");
  }
}
