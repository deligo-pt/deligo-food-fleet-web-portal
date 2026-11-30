export interface ILogin {
  _id: string;
  loginAt: string;
  status: string;
  failureReason?: string;
  ipAddress?: string;
  browser?: string;
  os?: string;
  userAgent?: string;
}

export interface ILoginPage {
  success: boolean;
  logins: ILogin[];
  total: number;
}
