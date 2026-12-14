import type { StyleSpecification } from 'maplibre-gl';

// Sade, yumuşak harita stili (OpenFreeMap vektör karoları, OpenMapTiles şeması).
// Bilerek yok: vapur/deniz hatları, raylar, yürüyüş yolları, mekân simgeleri, ev numaraları, sınırlar.
// Var: deniz, parklar, binalar (yakında), yollar (ince). Yer adı yok: ilçe ve deniz adlarını
// uygulama kendisi basar (src/data/districts.ts), böylece yedek haritada da aynı sadelik olur.

const C = {
  land: '#f6f2e9',
  water: '#cfe3e6',
  park: '#e2ead9',
  building: '#ebe6db',
  roadMinor: '#ffffff',
  roadMajor: '#ffffff',
  roadMotorway: '#f7f3ea',
};

export const SOFT_STYLE: StyleSpecification = {
  version: 8,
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
      minzoom: 15,
      filter: ['all', ['in', ['get', 'class'], ['literal', ['minor']]], ['!=', ['get', 'brunnel'], 'tunnel']],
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
  ],
};
