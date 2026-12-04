export interface IExecuteUseCase<Args extends unknown[], Result> {
  execute(...args: Args): Promise<Result>;
}

export const executeUseCase = <Args extends unknown[], Result>(
  action: (...args: Args) => Promise<Result>,
): IExecuteUseCase<Args, Result> => ({ execute: (...args) => action(...args) });
