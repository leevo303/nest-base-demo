export {};
import { Request as RequestRoot } from 'express';

import { IDataSign } from '../dataSign.type';

declare global {
  /**
   * Now declare things that go in the global namespace,
   * or augment existing declarations in the global namespace.
   */
  interface Request extends RequestRoot {
    user: IDataSign;
  }
}
