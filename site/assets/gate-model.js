export function gateModel() {
  const light = [0, 4, 4, 0, 0, 4, 0].map((value, i) => ({
    t: [10, 12, 13, 17, 18, 19, 20][i], value, segment: 0,
  }));
  return {
    version: 1, name: 'Light gate model',
    channels: { light: { quantity: 'voltage', unit: 'V', clock: 'model' } },
    samples: { light },
  };
}
