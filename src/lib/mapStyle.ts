import type { StyleSpecification } from 'maplibre-gl';

// Sade, yumuşak harita stili (OpenFreeMap vektör karoları, OpenMapTiles şeması).
// Bilerek yok: vapur/deniz hatları, raylar, yürüyüş yolları, mekân simgeleri, ev numaraları, sınırlar.
// Var: deniz, parklar, binalar (yakında), yollar (ince), semt ve deniz adları.

const C = {
  land: '#fff4ea',
  water: '#c6def5',
  park: '#dcefd6',
  building: '#f7e6da',
  roadMinor: '#ffffff',
  roadMajor: '#ffffff',
  roadMotorway: '#ffe1cc',
  label: '#7d6f92',
  waterLabel: '#7aa3cf',
  halo: '#fff7ee',
};

export const SOFT_STYLE: StyleSpecification = {
  version: 8,
  glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  sources: {
    omt: {
      type: 'vector',
      url: 'https://tiles.openfreemap.org/planet',
      attribution:
        '<a href="https://openfreemap.org" target="_blank">OpenFreeMap</a> © <a href="https://www.openmaptiles.org/" target="_blank">OpenMapTiles</a> Data from <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a>',
    },
  },
  layers: [
    { id: 'land', type: 'background', paint: { 'background-color': C.land } },
    {
      id: 'park',
      type: 'fill',
      source: 'omt',
      'source-layer': 'park',
      paint: { 'fill-color': C.park, 'fill-opacity': 0.8 },
    },
    {
      id: 'green',
      type: 'fill',
      source: 'omt',
      'source-layer': 'landcover',
      filter: ['in', ['get', 'class'], ['literal', ['grass', 'wood']]],
      paint: { 'fill-color': C.park, 'fill-opacity': 0.6 },
    },
    {
      id: 'water',
      type: 'fill',
      source: 'omt',
      'source-layer': 'water',
      filter: ['!=', ['get', 'brunnel'], 'tunnel'],
      paint: { 'fill-color': C.water },
    },
    {
      id: 'building',
      type: 'fill',
      source: 'omt',
      'source-layer': 'building',
      minzoom: 15,
      paint: { 'fill-color': C.building, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 15, 0, 16, 0.7] },
    },
    {
      id: 'road-minor',
      type: 'line',
      source: 'omt',
      'source-layer': 'transportation',
      minzoom: 13,
      filter: ['all', ['in', ['get', 'class'], ['literal', ['minor', 'service']]], ['!=', ['get', 'brunnel'], 'tunnel']],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': C.roadMinor, 'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], 13, 0.5, 18, 8] },
    },
    {
      id: 'road-major',
      type: 'line',
      source: 'omt',
      'source-layer': 'transportation',
      minzoom: 10,
      filter: ['all', ['in', ['get', 'class'], ['literal', ['primary', 'secondary', 'tertiary', 'trunk']]], ['!=', ['get', 'brunnel'], 'tunnel']],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': C.roadMajor, 'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], 10, 0.6, 18, 14] },
    },
    {
      id: 'road-motorway',
      type: 'line',
      source: 'omt',
      'source-layer': 'transportation',
      minzoom: 8,
      filter: ['all', ['==', ['get', 'class'], 'motorway'], ['!=', ['get', 'brunnel'], 'tunnel']],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': C.roadMotorway, 'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], 8, 0.8, 18, 16] },
    },
    {
      id: 'water-name',
      type: 'symbol',
      source: 'omt',
      'source-layer': 'water_name',
      filter: ['==', ['geometry-type'], 'Point'],
      layout: {
        'text-field': ['coalesce', ['get', 'name:tr'], ['get', 'name']],
        'text-font': ['Noto Sans Italic'],
        'text-size': 13,
        'text-letter-spacing': 0.1,
      },
      paint: { 'text-color': C.waterLabel, 'text-halo-color': C.halo, 'text-halo-width': 1 },
    },
    {
      id: 'place-neighbourhood',
      type: 'symbol',
      source: 'omt',
      'source-layer': 'place',
      minzoom: 12,
      filter: ['in', ['get', 'class'], ['literal', ['suburb', 'quarter', 'neighbourhood']]],
      layout: {
        'text-field': ['coalesce', ['get', 'name:tr'], ['get', 'name']],
        'text-font': ['Noto Sans Bold'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 12, 11, 16, 14],
        'text-transform': 'uppercase',
        'text-letter-spacing': 0.08,
        'text-max-width': 8,
      },
      paint: { 'text-color': C.label, 'text-opacity': 0.75, 'text-halo-color': C.halo, 'text-halo-width': 1.2 },
    },
    {
      id: 'place-city',
      type: 'symbol',
      source: 'omt',
      'source-layer': 'place',
      maxzoom: 12,
      filter: ['in', ['get', 'class'], ['literal', ['city', 'town']]],
      layout: { 'text-field': ['coalesce', ['get', 'name:tr'], ['get', 'name']], 'text-font': ['Noto Sans Bold'], 'text-size': 14 },
      paint: { 'text-color': C.label, 'text-halo-color': C.halo, 'text-halo-width': 1.2 },
    },
  ],
};
