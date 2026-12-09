import {
  type DomainUsage,
  VisionCompareDataDescriptor,
  VisionDescribeDataDescriptor,
  VisionOcrDataDescriptor,
  type VisionProcessedMedia,
} from '@triplef/agent/schemas';

import type {
  CreateVisionImageResultParams,
  VisionImageOperation,
  VisionImageResponseFor,
  VisionImageResultFor,
} from './create-vision-image-result.helper.types.js';

interface VisionImageResultBase {
  processedMedia: VisionProcessedMedia[];
  usage: DomainUsage;
}

type VisionImageResultFactory<TOperation extends VisionImageOperation> = (
  response: VisionImageResponseFor<TOperation>,
  base: VisionImageResultBase,
) => VisionImageResultFor<TOperation>;

const RESULT_FACTORIES: {
  [TOperation in VisionImageOperation]: VisionImageResultFactory<TOperation>;
} = {
  describe: (response, base) => ({
    ...base,
    operation: 'describe',
    outputType: VisionDescribeDataDescriptor.dataType,
    schemaVersion: VisionDescribeDataDescriptor.schemaVersion,
    result: response.result,
  }),
  compare: (response, base) => ({
    ...base,
    operation: 'compare',
    outputType: VisionCompareDataDescriptor.dataType,
    schemaVersion: VisionCompareDataDescriptor.schemaVersion,
    result: response.result,
  }),
  ocr: (response, base) => ({
    ...base,
    operation: 'ocr',
    outputType: VisionOcrDataDescriptor.dataType,
    schemaVersion: VisionOcrDataDescriptor.schemaVersion,
    result: response.result,
  }),
};

/** Preserve the operation/result/discriminant relationship of the Vision union. */
export function createVisionImageResult<
  TOperation extends VisionImageOperation,
>(
  params: CreateVisionImageResultParams<TOperation>,
): VisionImageResultFor<TOperation> {
  const { response } = params;
  return RESULT_FACTORIES[response.operation](response, {
    processedMedia: params.processedMedia,
    usage: params.usage,
  });
}
