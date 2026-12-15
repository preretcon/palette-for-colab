'use strict';
// Static outputs are in the notebook. Widgets and mixed text/HTML outputs
// can be hosted in a dedicated outputframe.html document.
function outputStyles(p, framed, dark, extra={}) {
  const track = extra.track || Palette.mix(p.bg,p.fg,.15);
  const border = extra.border || Palette.mix(p.bg,p.fg,.25);
  const variables = {
    '--colab-primary-surface-color':p.bg, '--colab-secondary-surface-color':p.bg,
    '--colab-primary-text-color':p.fg, '--colab-secondary-text-color':p.comment,
    '--colab-border-color':border, '--colab-anchor-color':p.fn,
    '--jp-layout-color0':p.bg, '--jp-layout-color1':p.bg, '--jp-layout-color2':track,
    '--jp-ui-font-color0':p.fg, '--jp-ui-font-color1':p.fg, '--jp-ui-font-color2':p.fg,
    '--jp-content-font-color0':p.fg, '--jp-content-font-color1':p.fg,
    '--jp-widgets-color':p.fg, '--jp-widgets-label-color':p.fg,
    '--jp-widgets-input-background-color':p.bg, '--jp-widgets-border-color':border,
    '--jp-widgets-progress-bar-color':p.fn, '--jp-brand-color1':p.fn
  };
  const shadowHost=extra.shadow?':host(colab-static-output-renderer), :host(colab-output-renderer), ':'';
  const host = shadowHost + (framed ? 'html:root, body, #output-area, #output-container, #output-body' :
    '.output-iframe-container, .output-iframe-sizer, .output-iframe-container iframe, .cell .output, .outputview, .output-content, colab-static-output-renderer, colab-output-renderer');
  let root = framed ? 'body' : ':is(.outputview,.output-content,.cell .output,.output-iframe-container,colab-static-output-renderer,colab-output-renderer,.widget-area)';
  if(extra.shadow)root=':is('+shadowHost+root+')';
  return `
    ${host} {
      ${Object.entries(variables).map(([k,v])=>k+':'+v+' !important;').join('\n')}
      color-scheme:${extra.scheme || (dark?'dark':'light')} !important;
      background-color:${p.bg} !important; color:${p.fg} !important;
    }
    ${root} :is(.stream,.output_text,.output-stream,.output_plain_text,.output-plaintext,.output_result,.widget-area,.widget-subarea,.jupyter-widgets,.widget-box,.widget-hbox,.widget-vbox),
    ${root} :is(.output_text,.stream,.output-stream,.output_plain_text,.output-plaintext,.output_result) pre {
      color:${p.fg} !important; background-color:${p.bg} !important;
    }
    ${root} :is(.widget-label,.widget-readout,.widget-html-content,.widget-inline-hbox,.widget-inline-vbox,.widget-progress,.widget-hprogress) {
      color:${p.fg} !important;
    }
    ${root} :is(.widget-progress,.widget-hprogress,.widget-vprogress,.jupyter-widgets) .progress {
      background-color:${track} !important; background-image:none !important;
    }
    ${root} :is(.widget-progress,.widget-hprogress,.widget-vprogress,.jupyter-widgets) .progress-bar:not(.progress-bar-danger,.progress-bar-warning,.progress-bar-success) {
      background-color:${p.fn} !important;
    }
    ${root} :is(table.dataframe, .output_markdown table, .rendered_html table, .dataframe th, .dataframe td) {
      color:${p.fg} !important; border-color:${border} !important;
    }
    ${root} :is(table.dataframe, .output_markdown table, .rendered_html table) {
      background-color:${p.bg} !important; border-collapse:collapse;
    }
    ${root} table.dataframe :is(td,th) {padding:5px 9px;border-bottom:1px solid ${border};}
    ${root} table.dataframe thead th {color:${p.fn} !important;background-color:${track} !important;}
    ${root} table.dataframe tbody tr:nth-child(even), ${root} .rendered_html tbody tr:nth-child(even) {
      background-color:${extra.stripe || Palette.mix(p.bg,p.fg,.045)} !important;
    }
    ${root} table.dataframe tbody tr:hover {background-color:${track} !important;}
    ${root} :is(.output_text, .stream, .output_markdown) a {color:${p.fn} !important;}
    ${root} :is(.output_error, .output-error) {border-inline-start:3px solid ${p.keyword};}
    ${root} progress {accent-color:${p.fn} !important;}
    ${root} progress::-webkit-progress-bar {background-color:${track} !important;}
    ${root} progress::-webkit-progress-value {background-color:${p.fn} !important;}
    ${framed ? 'body > pre, #output-area > pre, .output > pre, #output-area .output, #output-area .output_subarea {background-color:'+p.bg+' !important;color:'+p.fg+' !important;}' : ''}
  `;
}
