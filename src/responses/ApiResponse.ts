type Pagination = {
  page?: number;
  limit?: number;
};

export class ApiResponse<T> {
  public pagination?: Pagination;

  constructor(
    public data?: Array<T> | T,
    public success: boolean = true,
    public code: number = 200,
  ) {}

  set page(page: number) {
    if (!this.pagination) {
      this.pagination = { page: page };
      return;
    }

    this.pagination.page = page;
  }

  set limit(limit: number) {
    if (!this.pagination) {
      this.pagination = { limit: limit };
      return;
    }

    this.pagination.limit = limit;
  }
}
