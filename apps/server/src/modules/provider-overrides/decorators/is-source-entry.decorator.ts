import {
  registerDecorator,
  ValidationOptions,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';

import { isSourceEntry } from '../helpers/is-source-entry.helper.js';

@ValidatorConstraint({ name: 'isSourceEntry', async: false })
class IsSourceEntryConstraint implements ValidatorConstraintInterface {
  validate(value: unknown): boolean {
    return isSourceEntry(value);
  }

  defaultMessage(): string {
    return 'must be a hostname, *.glob, or /regex/ pattern';
  }
}

export function IsSourceEntry(
  validationOptions?: ValidationOptions,
): (object: object, propertyName: string) => void {
  return function (object: object, propertyName: string): void {
    registerDecorator({
      target: object.constructor,
      propertyName,
      options: validationOptions,
      constraints: [],
      validator: IsSourceEntryConstraint,
    });
  };
}
